import subprocess

from ai_dev_agent.events import AgentEvent, AgentEventType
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
