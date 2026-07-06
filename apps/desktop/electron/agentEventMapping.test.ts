import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@ai-dev/shared";
import {
  getTerminalAgentRunStatus,
  isBlockingAgentStatusEvent,
  isResumableFailedAgentEvent
} from "./agentEventMapping";

function agentEvent(type: AgentEvent["type"], payload?: Record<string, unknown>): AgentEvent {
  return {
    id: `evt_${type}`,
    runId: "run_test",
    type,
    ts: "2026-07-06T00:00:00.000Z",
    payload
  };
}

describe("agent event mapping", () => {
  it("maps only terminal events to run status", () => {
    expect(getTerminalAgentRunStatus(agentEvent("task.completed"))).toBe("completed");
    expect(getTerminalAgentRunStatus(agentEvent("task.failed"))).toBe("failed");
    expect(getTerminalAgentRunStatus(agentEvent("task.status", { status: "blocked" }))).toBeNull();
  });

  it("treats blocked and needs-user-action statuses as blocked task states", () => {
    expect(isBlockingAgentStatusEvent(agentEvent("task.status", { status: "blocked" }))).toBe(true);
    expect(isBlockingAgentStatusEvent(agentEvent("task.status", { status: "needs_user_action" }))).toBe(true);
    expect(isBlockingAgentStatusEvent(agentEvent("task.status", { status: "tests_failed" }))).toBe(false);
    expect(isBlockingAgentStatusEvent(agentEvent("task.status", { status: "retrying" }))).toBe(false);
  });

  it("treats resumable failed events as blocked task states", () => {
    expect(isResumableFailedAgentEvent(agentEvent("task.failed", { status: "blocked" }))).toBe(true);
    expect(isResumableFailedAgentEvent(agentEvent("task.failed", { canResume: true }))).toBe(true);
    expect(isResumableFailedAgentEvent(agentEvent("task.failed", { status: "failed" }))).toBe(false);
    expect(isResumableFailedAgentEvent(agentEvent("task.completed", { canResume: true }))).toBe(false);
  });
});
