import subprocess

from ai_dev_agent.events import AgentEvent, AgentEventType, AgentProgressStatus
from ai_dev_agent.providers import ProviderEditProposal, ProviderPlan
from ai_dev_agent.runtime import AgentRuntime, emit_jsonl


def test_runtime_emits_bounded_git_and_diff_events(tmp_path) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "README.md").write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    (tmp_path / "README.md").write_text("hello\nworld\n", encoding="utf-8")

    runtime = AgentRuntime(
        repo=tmp_path,
        task="Inspect repo",
        model="openai/gpt-4.1",
        run_id="run_test",
        test_timeout_seconds=1,
    )

    events = list(runtime.run())
    event_types = [event.type for event in events]

    assert event_types[0] == AgentEventType.TASK_STARTED
    assert AgentEventType.TOOL_CALL in event_types
    assert AgentEventType.TOOL_RESULT in event_types
    assert AgentEventType.DIFF_READY in event_types
    assert event_types[-1] == AgentEventType.TASK_COMPLETED

    diff_event = next(event for event in events if event.type == AgentEventType.DIFF_READY)
    assert diff_event.payload is not None
    assert diff_event.payload["changedFiles"][0]["path"] == "README.md"


def test_runtime_emits_edit_proposal_without_writing(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    readme = tmp_path / "README.md"
    readme.write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Propose README update",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="README.md",
                    replacement="hello\nworld\n",
                    summary="Append a smoke line",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update README.md",
            model="openai/gpt-4.1",
            run_id="run_edit",
        ).run()
    )

    proposal_event = next(
        event
        for event in events
        if event.type == AgentEventType.TOOL_RESULT
        and event.payload
        and event.payload.get("name") == "file.edit_proposal"
    )
    proposal = proposal_event.payload["metadata"]["proposal"]

    assert proposal["filePath"] == "README.md"
    assert proposal["requiresApproval"] is True
    assert proposal["writesFile"] is False
    assert "+world" in proposal["diff"]
    assert readme.read_text(encoding="utf-8").replace("\r\n", "\n") == "hello\n"


def test_runtime_autopilot_writes_file(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    readme = tmp_path / "README.md"
    readme.write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Write README update",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="README.md",
                    replacement="hello\nautopilot\n",
                    summary="Append an autopilot line",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update README.md",
            model="openai/gpt-4.1",
            run_id="run_autopilot",
            permission_mode="autopilot",
        ).run()
    )

    write_call = next(
        event
        for event in events
        if event.type == AgentEventType.TOOL_CALL
        and event.payload
        and event.payload.get("name") == "file.write"
    )
    changed_event = next(event for event in events if event.type == AgentEventType.FILE_CHANGED)

    assert write_call.payload["requiresApproval"] is False
    assert changed_event.payload["filePath"] == "README.md"
    assert changed_event.payload["writesFile"] is True
    assert readme.read_text(encoding="utf-8").replace("\r\n", "\n") == "hello\nautopilot\n"


def test_emit_jsonl_redacts_direct_event_payloads(capsys, monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", "jsonl-secret-value-123")
    event = AgentEvent(
        runId="run_jsonl",
        type=AgentEventType.TOOL_RESULT,
        message="tool leaked jsonl-secret-value-123",
        payload={"stdout": "token jsonl-secret-value-123"},
    )

    emit_jsonl(iter([event]))
    output = capsys.readouterr().out

    assert "jsonl-secret-value-123" not in output
    assert "[REDACTED]" in output


def test_runtime_autopilot_retries_after_failed_tests(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("PYTEST_DISABLE_PLUGIN_AUTOLOAD", "1")
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "pyproject.toml").write_text("[project]\nname = \"retry-fixture\"\nversion = \"0.1.0\"\n", encoding="utf-8")
    (tmp_path / "app.py").write_text("def answer():\n    return 1\n", encoding="utf-8")
    tests_dir = tmp_path / "tests"
    tests_dir.mkdir()
    (tests_dir / "test_app.py").write_text(
        "from app import answer\n\n\ndef test_answer():\n    assert answer() == 1\n",
        encoding="utf-8",
    )
    subprocess.run(["git", "add", "."], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    plans = iter(
        [
            ProviderPlan(
                provider="openai",
                model="gpt-4.1",
                available=True,
                summary="First attempt breaks the test",
                source="test",
                edit_proposals=(
                    ProviderEditProposal(
                        file_path="app.py",
                        replacement="def answer():\n    return 10\n",
                        summary="Introduce a failing implementation",
                    ),
                ),
            ),
            ProviderPlan(
                provider="openai",
                model="gpt-4.1",
                available=True,
                summary="Repair after failed tests",
                source="test",
                edit_proposals=(
                    ProviderEditProposal(
                        file_path="app.py",
                        replacement="def answer():\n    return 1\n",
                        summary="Restore the expected implementation",
                    ),
                ),
            ),
        ]
    )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", lambda **_kwargs: next(plans))
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update app.py and keep tests passing",
            model="openai/gpt-4.1",
            run_id="run_retry",
            permission_mode="autopilot",
            test_timeout_seconds=15,
        ).run()
    )

    status_payloads = [
        event.payload
        for event in events
        if event.type == AgentEventType.TASK_STATUS and event.payload
    ]
    statuses = [payload["status"] for payload in status_payloads]
    command_outputs = [event for event in events if event.type == AgentEventType.COMMAND_OUTPUT]

    assert AgentProgressStatus.TESTS_FAILED in statuses
    assert AgentProgressStatus.RETRYING in statuses
    assert command_outputs[0].payload["exitCode"] != 0
    assert command_outputs[-1].payload["exitCode"] == 0
    assert events[-1].type == AgentEventType.TASK_COMPLETED
    assert events[-1].payload["planner"]["attempts"] == 2
    assert (tmp_path / "app.py").read_text(encoding="utf-8").replace("\r\n", "\n") == "def answer():\n    return 1\n"


def test_runtime_blocked_failed_tests_emit_resumable_metadata(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("PYTEST_DISABLE_PLUGIN_AUTOLOAD", "1")
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "pyproject.toml").write_text("[project]\nname = \"resume-fixture\"\nversion = \"0.1.0\"\n", encoding="utf-8")
    (tmp_path / "app.py").write_text("def answer():\n    return 1\n", encoding="utf-8")
    tests_dir = tmp_path / "tests"
    tests_dir.mkdir()
    (tests_dir / "test_app.py").write_text(
        "from app import answer\n\n\ndef test_answer():\n    assert answer() == 1\n",
        encoding="utf-8",
    )
    subprocess.run(["git", "add", "."], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    plans = iter(
        [
            ProviderPlan(
                provider="openai",
                model="gpt-4.1",
                available=True,
                summary="First attempt breaks the test",
                source="test",
                edit_proposals=(
                    ProviderEditProposal(
                        file_path="app.py",
                        replacement="def answer():\n    return 10\n",
                        summary="Introduce a failing implementation",
                    ),
                ),
            ),
            ProviderPlan(
                provider="openai",
                model="gpt-4.1",
                available=True,
                summary="No safe repair proposal is available",
                source="test",
                edit_proposals=(),
            ),
        ]
    )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", lambda **_kwargs: next(plans))
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update app.py and keep tests passing",
            model="openai/gpt-4.1",
            run_id="run_resume_contract",
            permission_mode="autopilot",
            test_timeout_seconds=15,
        ).run()
    )

    blocked_status = next(
        event.payload
        for event in events
        if event.type == AgentEventType.TASK_STATUS
        and event.payload
        and event.payload.get("status") == AgentProgressStatus.BLOCKED
    )
    final_event = events[-1]

    assert blocked_status["canResume"] is True
    assert blocked_status["resumeStrategy"] == "request_user_input"
    assert blocked_status["resumeReason"] == "no_repair_proposal"
    assert blocked_status["continuationId"] == "run_resume_contract:2:no_repair_proposal"
    assert "resume" not in blocked_status
    assert final_event.type == AgentEventType.TASK_FAILED
    assert final_event.payload["status"] == AgentProgressStatus.BLOCKED
    assert final_event.payload["reason"] == "no_repair_proposal"
    assert final_event.payload["canResume"] is True
    assert final_event.payload["resumeStrategy"] == "request_user_input"
    assert final_event.payload["resumeReason"] == "no_repair_proposal"
    assert final_event.payload["continuationId"] == "run_resume_contract:2:no_repair_proposal"
    assert "resume" not in final_event.payload


def test_runtime_blocks_autopilot_proposal_outside_context(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "README.md").write_text("hello\n", encoding="utf-8")
    secret = tmp_path / "secret.py"
    secret.write_text("TOKEN = 'keep'\n", encoding="utf-8")
    subprocess.run(["git", "add", "."], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Try to edit a file that was not read",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="secret.py",
                    replacement="TOKEN = 'changed'\n",
                    summary="Unauthorized edit",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update README.md",
            model="openai/gpt-4.1",
            run_id="run_policy",
            permission_mode="autopilot",
        ).run()
    )

    blocked_result = next(
        event
        for event in events
        if event.type == AgentEventType.TOOL_RESULT
        and event.payload
        and event.payload.get("name") == "file.write"
    )
    final_event = events[-1]

    assert blocked_result.payload["success"] is False
    assert blocked_result.payload["metadata"]["reason"] == "path_not_allowed"
    assert blocked_result.payload["metadata"]["policy"]["code"] == "path_not_in_context"
    assert blocked_result.payload["metadata"]["writesFile"] is False
    assert final_event.type == AgentEventType.TASK_FAILED
    assert final_event.payload["reason"] == "edit_proposal_path_not_allowed"
    assert final_event.payload["canResume"] is True
    assert final_event.payload["resumeStrategy"] == "request_user_input"
    assert final_event.payload["resumeReason"] == "edit_proposal_path_not_allowed"
    assert final_event.payload["continuationId"] == "run_policy:1:edit_proposal_path_not_allowed"
    assert "resume" not in final_event.payload
    assert secret.read_text(encoding="utf-8") == "TOKEN = 'keep'\n"


def test_runtime_blocks_dangerous_proposal_path(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "README.md").write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Try traversal",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="../outside.py",
                    replacement="print('nope')\n",
                    summary="Traversal edit",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update README.md",
            model="openai/gpt-4.1",
            run_id="run_traversal_policy",
            permission_mode="autopilot",
        ).run()
    )

    blocked_result = next(
        event
        for event in events
        if event.type == AgentEventType.TOOL_RESULT
        and event.payload
        and event.payload.get("name") == "file.write"
    )

    assert blocked_result.payload["success"] is False
    assert blocked_result.payload["metadata"]["policy"]["code"] == "invalid_repo_path"
    assert not (tmp_path.parent / "outside.py").exists()


def test_runtime_blocks_sensitive_generated_proposal_path(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "README.md").write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Try generated path",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="node_modules/pkg/index.js",
                    replacement="module.exports = 1\n",
                    summary="Generated edit",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Update README.md",
            model="openai/gpt-4.1",
            run_id="run_generated_policy",
            permission_mode="autopilot",
        ).run()
    )

    blocked_result = next(
        event
        for event in events
        if event.type == AgentEventType.TOOL_RESULT
        and event.payload
        and event.payload.get("name") == "file.write"
    )

    assert blocked_result.payload["success"] is False
    assert blocked_result.payload["metadata"]["policy"]["code"] == "sensitive_or_generated_path"
    assert not (tmp_path / "node_modules" / "pkg" / "index.js").exists()


def test_runtime_allows_explicit_new_file_proposal(tmp_path, monkeypatch) -> None:
    subprocess.run(["git", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=tmp_path, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=tmp_path, check=True)
    (tmp_path / "README.md").write_text("hello\n", encoding="utf-8")
    subprocess.run(["git", "add", "README.md"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=tmp_path, check=True, capture_output=True, text=True)

    def fake_plan(**_kwargs):
        return ProviderPlan(
            provider="openai",
            model="gpt-4.1",
            available=True,
            summary="Create requested file",
            source="test",
            edit_proposals=(
                ProviderEditProposal(
                    file_path="src/new_module.py",
                    replacement="VALUE = 1\n",
                    summary="Create the requested module",
                ),
            ),
        )

    monkeypatch.setattr("ai_dev_agent.runtime.create_agent_plan", fake_plan)
    events = list(
        AgentRuntime(
            repo=tmp_path,
            task="Create src/new_module.py",
            model="openai/gpt-4.1",
            run_id="run_new_file_policy",
            permission_mode="autopilot",
        ).run()
    )

    assert events[-1].type == AgentEventType.TASK_COMPLETED
    assert (tmp_path / "src" / "new_module.py").read_text(encoding="utf-8") == "VALUE = 1\n"
