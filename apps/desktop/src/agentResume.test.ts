import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@ai-dev/shared";
import { getResumableRunState } from "./agentResume";

function agentEvent(id: string, payload?: Record<string, unknown>): AgentEvent {
  return {
    id,
    runId: "run_test",
    type: "task.status",
    ts: "2026-07-06T00:00:00.000Z",
    payload
  };
}

describe("getResumableRunState", () => {
  it("returns the latest flat resumable metadata", () => {
    const state = getResumableRunState([
      agentEvent("evt_old", { canResume: true, resumeReason: "tests_failed" }),
      agentEvent("evt_new", {
        canResume: true,
        resumeStrategy: "request_user_input",
        resumeReason: "no_repair_proposal",
        resumePrompt: "Continue with repair instructions.",
        continuationId: "run_test:2:no_repair_proposal"
      })
    ]);

    expect(state).toEqual({
      eventId: "evt_new",
      canResume: true,
      resumeStrategy: "request_user_input",
      resumeReason: "no_repair_proposal",
      resumePrompt: "Continue with repair instructions.",
      continuationId: "run_test:2:no_repair_proposal"
    });
  });

  it("keeps blocked status visible even when backend resume is not available", () => {
    expect(getResumableRunState([agentEvent("evt_blocked", { status: "blocked" })])).toMatchObject({
      eventId: "evt_blocked",
      canResume: false
    });
  });

  it("ignores retry-only status events", () => {
    expect(getResumableRunState([agentEvent("evt_retry", { status: "retrying" })])).toBeNull();
  });
});
