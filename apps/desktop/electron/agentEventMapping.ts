import type { AgentEvent, AgentRunStatus } from "@ai-dev/shared";

export function getTerminalAgentRunStatus(event: AgentEvent): AgentRunStatus | null {
  if (event.type === "task.completed") {
    return "completed";
  }

  if (event.type === "task.failed") {
    return "failed";
  }

  return null;
}

export function isBlockingAgentStatusEvent(event: AgentEvent): boolean {
  if (event.type !== "task.status") {
    return false;
  }

  const status = getPayloadValue(event, "status");
  return status === "blocked" || status === "needs_user_action";
}

export function isResumableFailedAgentEvent(event: AgentEvent): boolean {
  if (event.type !== "task.failed") {
    return false;
  }

  return getPayloadValue(event, "status") === "blocked" || getPayloadValue(event, "canResume") === true;
}

function getPayloadValue(event: AgentEvent, key: string): unknown {
  const payload = event.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return undefined;
  }

  return (payload as Record<string, unknown>)[key];
}
