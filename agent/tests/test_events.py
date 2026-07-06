from pathlib import Path

import ai_dev_agent.events as events_module
from ai_dev_agent.events import AgentEventType, make_event


def test_make_event_uses_shared_contract_names() -> None:
    event = make_event(
        run_id="run_test",
        event_type=AgentEventType.TASK_STARTED,
        message="Started",
    )

    payload = event.model_dump(mode="json")

    assert payload["runId"] == "run_test"
    assert payload["type"] == "task.started"
    assert payload["message"] == "Started"
    assert payload["id"].startswith("evt_")


def test_pytest_imports_local_agent_package() -> None:
    events_path = Path(events_module.__file__).resolve()

    assert events_path.parent.name == "ai_dev_agent"
    assert events_path.parents[1].name == "agent"


def test_make_event_redacts_sensitive_env_values(monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", "test-secret-value-123")

    event = make_event(
        run_id="run_secret",
        event_type=AgentEventType.COMMAND_OUTPUT,
        message="provider returned test-secret-value-123",
        payload={
            "stdout": "token=test-secret-value-123",
            "nested": {"apiKey": "test-secret-value-123"},
        },
    )
    serialized = event.model_dump_json()

    assert "test-secret-value-123" not in serialized
    assert serialized.count("[REDACTED]") >= 3


def test_make_event_redacts_secret_shaped_tokens() -> None:
    event = make_event(
        run_id="run_secret_shape",
        event_type=AgentEventType.TOOL_RESULT,
        message="accidental token sk-testSecretToken1234567890",
        payload={"authorization": "Bearer abcdefghijklmnopqrstuvwxyz123456"},
    )
    serialized = event.model_dump_json()

    assert "sk-testSecretToken1234567890" not in serialized
    assert "abcdefghijklmnopqrstuvwxyz123456" not in serialized
    assert "[REDACTED]" in serialized
