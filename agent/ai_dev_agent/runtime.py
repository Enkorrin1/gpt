from __future__ import annotations

import json
import re
import time
from collections.abc import Iterator
from pathlib import Path

from ai_dev_agent.events import AgentEvent, AgentEventType, AgentProgressStatus, make_event, redact_secrets
from ai_dev_agent.providers import create_agent_plan, parse_model_route
from ai_dev_agent.tools.contracts import CommandResult, ToolCall, ToolResult, ToolRisk
from ai_dev_agent.tools.file_tools import build_edit_proposal, read_text_file, write_text_file
from ai_dev_agent.tools.git_tools import get_diff_stat, get_git_summary
from ai_dev_agent.tools.registry import list_tool_definitions
from ai_dev_agent.tools.test_tools import describe_test_detection, run_detected_tests


class AgentRuntime:
    def __init__(
        self,
        *,
        repo: Path,
        task: str,
        model: str,
        run_id: str,
        max_steps: int = 8,
        test_timeout_seconds: int = 25,
        run_tests: bool = False,
        permission_mode: str = "review",
    ) -> None:
        self.repo = repo
        self.task = task
        self.model = model
        self.run_id = run_id
        self.max_steps = max_steps
        self.test_timeout_seconds = test_timeout_seconds
        self.run_tests = run_tests
        self.permission_mode = "autopilot" if permission_mode == "autopilot" else "review"

    def run(self) -> Iterator[AgentEvent]:
        route = parse_model_route(self.model)
        yield make_event(
            run_id=self.run_id,
            event_type=AgentEventType.TASK_STARTED,
            message="Task started",
            payload={
                "repo": str(self.repo),
                "model": route.model,
                "provider": route.provider,
                "maxSteps": self.max_steps,
                "permissions": {
                    "mode": self.permission_mode,
                    "write": "auto" if self.permission_mode == "autopilot" else "approval-required",
                    "execute": "auto" if self.permission_mode == "autopilot" else "approval-required",
                    "destructive": False,
                },
                "tools": list_tool_definitions(),
            },
        )

        if not self.repo.exists():
            yield make_event(
                run_id=self.run_id,
                event_type=AgentEventType.TASK_FAILED,
                message="Repository path does not exist",
                payload={"repo": str(self.repo)},
            )
            return

        yield self._tool_call("git.summary", {"repo": str(self.repo)}, ToolRisk.READ)
        git_summary = get_git_summary(self.repo)
        yield self._tool_result(
            ToolResult(
                name="git.summary",
                success=bool(git_summary.get("isGitRepo")),
                summary="Read Git status" if git_summary.get("isGitRepo") else "Repository is not a Git repo",
                metadata=git_summary,
            )
        )

        if not git_summary.get("isGitRepo"):
            yield make_event(
                run_id=self.run_id,
                event_type=AgentEventType.TASK_FAILED,
                message=str(git_summary.get("error") or "Repository is not a Git repository"),
                payload=git_summary,
            )
            return

        yield self._tool_call("git.diff_stat", {"repo": str(self.repo)}, ToolRisk.READ)
        diff_stat = get_diff_stat(self.repo)
        yield self._tool_result(
            ToolResult(
                name="git.diff_stat",
                success=True,
                summary=(
                    f"{diff_stat['fileCount']} changed files, "
                    f"+{diff_stat['additions']} -{diff_stat['deletions']}"
                ),
                metadata=diff_stat,
            )
        )

        yield self._tool_call("tests.detect", {"repo": str(self.repo)}, ToolRisk.READ)
        test_detection = describe_test_detection(self.repo)
        yield self._tool_result(
            ToolResult(
                name="tests.detect",
                success=True,
                summary=(
                    "Detected test command"
                    if test_detection["detected"]
                    else "No test command detected"
                ),
                metadata=test_detection,
            )
        )

        file_contexts, read_events = self._read_candidate_files(diff_stat)
        for event in read_events:
            yield event

        planner_results = []
        test_result: CommandResult | None = None
        tests_unresolved = False
        blocked_reason: str | None = None
        max_attempts = 2 if self.permission_mode == "autopilot" else 1
        attempt = 1
        while attempt <= max_attempts:
            planner_result = create_agent_plan(
                route=route,
                task=self.task,
                repo_context=_build_repo_context(
                    git_summary=git_summary,
                    diff_stat=diff_stat,
                    test_detection=test_detection,
                    file_contexts=file_contexts,
                    attempt=attempt,
                    previous_test_result=test_result,
                ),
            )
            planner_results.append(planner_result)
            yield make_event(
                run_id=self.run_id,
                event_type=AgentEventType.ASSISTANT_DELTA,
                message=planner_result.summary,
                payload={
                    "provider": planner_result.provider,
                    "model": planner_result.model,
                    "source": planner_result.source,
                    "available": planner_result.available,
                    "error": planner_result.error,
                    "attempt": attempt,
                },
            )

            wrote_files: list[dict[str, object]] = []
            for provider_proposal in planner_result.edit_proposals[:3]:
                tool_name = "file.write" if self.permission_mode == "autopilot" else "file.edit_proposal"
                yield self._tool_call(
                    tool_name,
                    {
                        "repo": str(self.repo),
                        "filePath": provider_proposal.file_path,
                        "summary": provider_proposal.summary,
                        "attempt": attempt,
                    },
                    ToolRisk.WRITE,
                )
                try:
                    proposal = build_edit_proposal(
                        self.repo,
                        provider_proposal.file_path,
                        provider_proposal.replacement,
                        run_id=self.run_id,
                        summary=provider_proposal.summary,
                    )
                    if not proposal.get("diff"):
                        yield self._tool_result(
                            ToolResult(
                                name=tool_name,
                                success=True,
                                summary=f"No changes proposed for {provider_proposal.file_path}",
                                risk=ToolRisk.WRITE,
                                metadata={
                                    "skipped": True,
                                    "reason": "empty_diff",
                                    "filePath": provider_proposal.file_path,
                                    "attempt": attempt,
                                },
                            )
                        )
                        continue

                    if self.permission_mode == "autopilot":
                        write_result = write_text_file(
                            self.repo,
                            provider_proposal.file_path,
                            provider_proposal.replacement,
                        )
                        changed_at = make_event(
                            run_id=self.run_id,
                            event_type=AgentEventType.FILE_CHANGED,
                            message=f"Wrote {provider_proposal.file_path}",
                            payload={
                                **write_result,
                                "summary": provider_proposal.summary,
                                "diff": proposal.get("diff"),
                                "permissionMode": self.permission_mode,
                                "writesFile": True,
                                "attempt": attempt,
                            },
                        )
                        wrote_files.append(write_result)
                        yield changed_at
                        yield self._tool_result(
                            ToolResult(
                                name=tool_name,
                                success=True,
                                summary=f"Wrote {provider_proposal.file_path}",
                                risk=ToolRisk.WRITE,
                                metadata={
                                    **write_result,
                                    "permissionMode": self.permission_mode,
                                    "writesFile": True,
                                    "attempt": attempt,
                                },
                            )
                        )
                        continue

                    yield self._tool_result(
                        ToolResult(
                            name="file.edit_proposal",
                            success=True,
                            summary=f"Approval required to apply {provider_proposal.file_path}",
                            risk=ToolRisk.WRITE,
                            metadata={"proposal": proposal, "attempt": attempt},
                        )
                    )
                except Exception as error:
                    yield self._tool_result(
                        ToolResult(
                            name=tool_name,
                            success=False,
                            summary=f"Could not {'write' if self.permission_mode == 'autopilot' else 'prepare edit proposal for'} {provider_proposal.file_path}",
                            risk=ToolRisk.WRITE,
                            metadata={
                                "filePath": provider_proposal.file_path,
                                "error": str(error),
                                "attempt": attempt,
                            },
                        )
                    )

            if (
                self.permission_mode == "autopilot"
                and test_result is not None
                and not _test_passed(test_result)
                and not wrote_files
            ):
                tests_unresolved = True
                blocked_reason = "no_repair_proposal"
                yield self._status_event(
                    AgentProgressStatus.BLOCKED,
                    "Autopilot could not produce a repair after failing tests",
                    {
                        "attempt": attempt,
                        "reason": "no_repair_proposal",
                        "nextAction": "Review test output or continue with additional instructions.",
                    },
                )
                break

            should_run_tests = self.run_tests or (self.permission_mode == "autopilot" and bool(wrote_files))
            if test_detection["command"] and should_run_tests:
                yield self._tool_call(
                    "tests.run",
                    {
                        "repo": str(self.repo),
                        "command": test_detection["command"],
                        "timeoutSeconds": self.test_timeout_seconds,
                        "attempt": attempt,
                    },
                    ToolRisk.EXECUTE,
                )
                test_result = run_detected_tests(
                    self.repo,
                    timeout_seconds=self.test_timeout_seconds,
                )
                if test_result:
                    yield make_event(
                        run_id=self.run_id,
                        event_type=AgentEventType.COMMAND_OUTPUT,
                        message=_format_command_output(test_result),
                        payload={**test_result.model_dump(mode="json"), "attempt": attempt},
                    )
                    yield self._tool_result(
                        ToolResult(
                            name="tests.run",
                            success=_test_passed(test_result),
                            summary=_test_summary(test_result),
                            risk=test_result.risk,
                            metadata={**test_result.model_dump(mode="json"), "attempt": attempt},
                        )
                    )

                    if not _test_passed(test_result) and self.permission_mode == "autopilot":
                        can_retry = attempt < max_attempts
                        tests_unresolved = True
                        blocked_reason = "tests_failed"
                        yield self._status_event(
                            AgentProgressStatus.TESTS_FAILED,
                            "Tests failed after Autopilot edits",
                            {
                                "attempt": attempt,
                                "canRetry": can_retry,
                                "nextAction": (
                                    "Retrying with failed test output."
                                    if can_retry
                                    else "Review test output or continue with additional instructions."
                                ),
                                "test": test_result.model_dump(mode="json"),
                            },
                        )
                        if can_retry:
                            yield self._status_event(
                                AgentProgressStatus.RETRYING,
                                "Retrying after failed tests",
                                {
                                    "attempt": attempt + 1,
                                    "previousAttempt": attempt,
                                    "reason": "tests_failed",
                                },
                            )
                            diff_stat = get_diff_stat(self.repo)
                            file_contexts, read_events = self._read_candidate_files(diff_stat)
                            for event in read_events:
                                yield event
                            attempt += 1
                            continue
                    else:
                        tests_unresolved = False
                        blocked_reason = None
                break

            skipped_reason = (
                "Test command detected but execution is waiting for user approval"
                if test_detection["command"]
                else "No standard test command was detected"
            )
            yield self._tool_result(
                ToolResult(
                    name="tests.run",
                    success=True,
                    summary=f"Skipped tests: {skipped_reason}",
                    risk=ToolRisk.EXECUTE,
                    metadata={
                        "skipped": True,
                        "reason": skipped_reason,
                        "command": test_detection["command"],
                        "attempt": attempt,
                    },
                )
            )
            if test_detection["command"]:
                yield self._status_event(
                    AgentProgressStatus.NEEDS_USER_ACTION,
                    "Test execution requires user approval",
                    {
                        "attempt": attempt,
                        "reason": "test_approval_required",
                        "command": test_detection["command"],
                        "nextAction": "Approve test execution or rerun with Autopilot.",
                    },
                )
            break

        time.sleep(0.05)
        final_diff_stat = get_diff_stat(self.repo)
        yield make_event(
            run_id=self.run_id,
            event_type=AgentEventType.DIFF_READY,
            message="Diff is ready for review",
            payload={
                "changedFiles": final_diff_stat.get("changedFiles", []),
                "test": test_result.model_dump(mode="json") if test_result else None,
                "permissionMode": self.permission_mode,
            },
        )

        final_planner_result = planner_results[-1]
        if tests_unresolved:
            final_blocked_reason = blocked_reason or "tests_failed"
            yield self._status_event(
                AgentProgressStatus.BLOCKED,
                "Autopilot is blocked after failed tests",
                {
                    "reason": final_blocked_reason,
                    "attempt": len(planner_results),
                    "nextAction": "Review test output or continue with additional instructions.",
                    "test": test_result.model_dump(mode="json") if test_result else None,
                },
            )
            yield make_event(
                run_id=self.run_id,
                event_type=AgentEventType.TASK_FAILED,
                message="Autopilot is blocked after failed tests",
                payload={
                    "changedFiles": final_diff_stat.get("fileCount", 0),
                    "testsPassed": _test_passed(test_result) if test_result else None,
                    "planner": {
                        "source": final_planner_result.source,
                        "available": final_planner_result.available,
                        "attempts": len(planner_results),
                    },
                    "permissionMode": self.permission_mode,
                    "status": AgentProgressStatus.BLOCKED,
                    "reason": final_blocked_reason,
                },
            )
            return

        yield make_event(
            run_id=self.run_id,
            event_type=AgentEventType.TASK_COMPLETED,
            message="Agent inspection completed",
            payload={
                "changedFiles": final_diff_stat.get("fileCount", 0),
                "testsPassed": _test_passed(test_result) if test_result else None,
                "planner": {
                    "source": final_planner_result.source,
                    "available": final_planner_result.available,
                    "attempts": len(planner_results),
                },
                "permissionMode": self.permission_mode,
            },
        )

    def _tool_call(self, name: str, args: dict[str, object], risk: ToolRisk) -> AgentEvent:
        call = ToolCall(
            name=name,
            args=args,
            risk=risk,
            requiresApproval=(
                risk in {ToolRisk.WRITE, ToolRisk.DESTRUCTIVE, ToolRisk.UNKNOWN}
                and not (self.permission_mode == "autopilot" and risk == ToolRisk.WRITE)
            ),
        )
        return make_event(
            run_id=self.run_id,
            event_type=AgentEventType.TOOL_CALL,
            message=name,
            payload=call.model_dump(mode="json"),
        )

    def _tool_result(self, result: ToolResult) -> AgentEvent:
        return make_event(
            run_id=self.run_id,
            event_type=AgentEventType.TOOL_RESULT,
            message=result.summary,
            payload=result.model_dump(mode="json"),
        )

    def _read_candidate_files(self, diff_stat: dict[str, object]) -> tuple[list[dict[str, object]], list[AgentEvent]]:
        file_contexts: list[dict[str, object]] = []
        events: list[AgentEvent] = []
        for file_path in _select_candidate_files(self.repo, self.task, diff_stat):
            events.append(self._tool_call("file.read", {"repo": str(self.repo), "filePath": file_path}, ToolRisk.READ))
            file_context = read_text_file(self.repo, file_path, max_bytes=12_000)
            file_contexts.append(file_context)
            events.append(
                self._tool_result(
                    ToolResult(
                        name="file.read",
                        success=not file_context.get("error"),
                        summary=f"Read {file_path}" if not file_context.get("error") else f"Could not read {file_path}",
                        metadata={
                            "path": file_context.get("path"),
                            "exists": file_context.get("exists"),
                            "truncated": file_context.get("truncated"),
                            "error": file_context.get("error"),
                        },
                    )
                )
            )
        return file_contexts, events

    def _status_event(
        self,
        status: AgentProgressStatus,
        message: str,
        payload: dict[str, object] | None = None,
    ) -> AgentEvent:
        return make_event(
            run_id=self.run_id,
            event_type=AgentEventType.TASK_STATUS,
            message=message,
            payload={"status": status, **(payload or {})},
        )


def emit_jsonl(events: Iterator[AgentEvent]) -> None:
    for event in events:
        print(json.dumps(redact_secrets(event.model_dump(mode="json")), ensure_ascii=False), flush=True)


def _format_command_output(result: CommandResult) -> str:
    lines = [
        f"$ {' '.join(result.command)}",
        f"exitCode={result.exitCode}" if result.exitCode is not None else "exitCode=null",
    ]
    if result.timedOut:
        lines.append("timedOut=true")
    if result.stdout.strip():
        lines.append(result.stdout.strip())
    if result.stderr.strip():
        lines.append(result.stderr.strip())
    return "\n".join(lines)


def _test_summary(result: CommandResult) -> str:
    if result.timedOut:
        return "Test command timed out"
    if result.exitCode is None:
        return "Test command could not start"
    if result.exitCode == 0:
        return "Tests passed"
    return f"Tests failed with exit code {result.exitCode}"


def _test_passed(result: CommandResult) -> bool:
    return result.exitCode == 0 and not result.timedOut


def _build_repo_context(
    *,
    git_summary: dict[str, object],
    diff_stat: dict[str, object],
    test_detection: dict[str, object],
    file_contexts: list[dict[str, object]],
    attempt: int = 1,
    previous_test_result: CommandResult | None = None,
) -> str:
    changed_files = diff_stat.get("changedFiles")
    files = changed_files if isinstance(changed_files, list) else []
    compact_files = [
        {
            "path": file.get("path"),
            "status": file.get("status"),
            "additions": file.get("additions"),
            "deletions": file.get("deletions"),
        }
        for file in files[:12]
        if isinstance(file, dict)
    ]
    context = {
        "repoName": git_summary.get("repoName"),
        "branch": git_summary.get("branch"),
        "isDirty": git_summary.get("isDirty"),
        "ahead": git_summary.get("ahead"),
        "behind": git_summary.get("behind"),
        "changedFileCount": diff_stat.get("fileCount"),
        "changedFiles": compact_files,
        "testCommand": test_detection.get("command"),
        "testDetected": test_detection.get("detected"),
        "attempt": attempt,
        "previousTest": _compact_test_result(previous_test_result),
        "files": [
            {
                "path": file.get("path"),
                "exists": file.get("exists"),
                "truncated": file.get("truncated"),
                "content": file.get("content"),
            }
            for file in file_contexts
            if file.get("exists") and not file.get("error")
        ],
    }
    return json.dumps(context, ensure_ascii=False, indent=2)


def _compact_test_result(result: CommandResult | None) -> dict[str, object] | None:
    if result is None:
        return None

    return {
        "command": result.command,
        "exitCode": result.exitCode,
        "timedOut": result.timedOut,
        "passed": _test_passed(result),
        "stdout": result.stdout[-4000:],
        "stderr": result.stderr[-4000:],
    }


def _select_candidate_files(repo: Path, task: str, diff_stat: dict[str, object]) -> list[str]:
    candidates: list[str] = []
    changed_files = diff_stat.get("changedFiles")
    if isinstance(changed_files, list):
        for file in changed_files:
            if isinstance(file, dict) and isinstance(file.get("path"), str):
                candidates.append(file["path"])

    mentioned = re.findall(r"[\w./\\-]+\.(?:py|ts|tsx|js|jsx|json|md|css|html|yml|yaml|toml)", task)
    candidates.extend(path.replace("\\", "/") for path in mentioned)

    for fallback in ("README.md", "package.json", "pyproject.toml"):
        if (repo / fallback).exists():
            candidates.append(fallback)

    unique: list[str] = []
    for candidate in candidates:
        normalized = candidate.replace("\\", "/").strip().lstrip("./")
        if normalized and normalized not in unique:
            unique.append(normalized)

    return unique[:4]
