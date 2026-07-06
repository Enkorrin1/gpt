from __future__ import annotations

import os
import re
from datetime import datetime, timezone
from enum import StrEnum
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field


class AgentEventType(StrEnum):
    TASK_STARTED = "task.started"
    TASK_STATUS = "task.status"
    ASSISTANT_DELTA = "assistant.delta"
    TOOL_CALL = "tool.call"
    TOOL_RESULT = "tool.result"
    COMMAND_OUTPUT = "command.output"
    FILE_CHANGED = "file.changed"
    DIFF_READY = "diff.ready"
    TASK_COMPLETED = "task.completed"
    TASK_FAILED = "task.failed"


class AgentProgressStatus(StrEnum):
    NEEDS_USER_ACTION = "needs_user_action"
    TESTS_FAILED = "tests_failed"
    RETRYING = "retrying"
    BLOCKED = "blocked"


class AgentEvent(BaseModel):
    id: str = Field(default_factory=lambda: f"evt_{uuid4().hex}")
    runId: str
    type: AgentEventType
    ts: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    message: str | None = None
    payload: dict[str, Any] | None = None


SENSITIVE_KEY_MARKERS = ("api_key", "apikey", "authorization", "password", "secret", "token")
SECRET_PATTERN = re.compile(
    r"(?i)\b("
    r"sk-[a-z0-9_-]{16,}|"
    r"github_pat_[a-z0-9_]{16,}|"
    r"gh[opsu]_[a-z0-9_]{16,}|"
    r"xox[baprs]-[a-z0-9-]{16,}|"
    r"bearer\s+[a-z0-9._~+/=-]{16,}"
    r")\b"
)
REDACTED = "[REDACTED]"


def make_event(
    *,
    run_id: str,
    event_type: AgentEventType,
    message: str | None = None,
    payload: dict[str, Any] | None = None,
) -> AgentEvent:
    return AgentEvent(
        runId=run_id,
        type=event_type,
        message=redact_secrets(message),
        payload=redact_secrets(payload),
    )


def redact_secrets(value: Any) -> Any:
    """Remove known secret-shaped values before events leave the agent."""
    secret_values = _sensitive_env_values()
    return _redact_value(value, secret_values)


def _redact_value(value: Any, secret_values: tuple[str, ...]) -> Any:
    if isinstance(value, str):
        redacted = value
        for secret in secret_values:
            redacted = redacted.replace(secret, REDACTED)
        return SECRET_PATTERN.sub(REDACTED, redacted)

    if isinstance(value, list):
        return [_redact_value(item, secret_values) for item in value]

    if isinstance(value, tuple):
        return tuple(_redact_value(item, secret_values) for item in value)

    if isinstance(value, dict):
        redacted: dict[Any, Any] = {}
        for key, item in value.items():
            if _is_sensitive_key(key):
                redacted[key] = REDACTED if item is not None else None
            else:
                redacted[key] = _redact_value(item, secret_values)
        return redacted

    return value


def _is_sensitive_key(key: Any) -> bool:
    return isinstance(key, str) and any(marker in key.lower() for marker in SENSITIVE_KEY_MARKERS)


def _sensitive_env_values() -> tuple[str, ...]:
    values = {
        value.strip()
        for key, value in os.environ.items()
        if _is_sensitive_key(key) and isinstance(value, str) and len(value.strip()) >= 8
    }
    return tuple(sorted(values, key=len, reverse=True))
