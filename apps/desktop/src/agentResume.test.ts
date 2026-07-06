import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@ai-dev/shared";
import { buildResumePrompt, getResumableRunState } from "./agentResume";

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

describe("buildResumePrompt", () => {
  it("builds a bounded continuation prompt from flat resume metadata", () => {
    const prompt = buildResumePrompt({
      originalTask: "Fix failing tests",
      userInstruction: "Prefer the smallest patch.",
      resume: {
        eventId: "evt_new",
        canResume: true,
        resumeStrategy: "request_user_input",
        resumeReason: "no_repair_proposal",
        resumePrompt: "Tests failed after the last repair attempt.",
        continuationId: "run_test:2:no_repair_proposal"
      }
    });

    expect(prompt).toContain("Continue the blocked AI Developer Desktop agent run.");
    expect(prompt).toContain("Original task:\nFix failing tests");
    expect(prompt).toContain("Reason: no_repair_proposal");
    expect(prompt).toContain("Strategy: request_user_input");
    expect(prompt).toContain("Continuation ID: run_test:2:no_repair_proposal");
    expect(prompt).toContain("Tests failed after the last repair attempt.");
    expect(prompt).toContain("Prefer the smallest patch.");
    expect(prompt).toContain("Do not run destructive Git or file operations");
  });

  it("uses safe fallbacks and strips control characters", () => {
    const prompt = buildResumePrompt({
      originalTask: "  ",
      userInstruction: "Continue\u0000 carefully.",
      resume: {
        eventId: "evt_blocked",
        canResume: true
      }
    });

    expect(prompt).toContain("Original task:\nContinue the selected task.");
    expect(prompt).toContain("Reason: blocked");
    expect(prompt).toContain("Strategy: continue_from_blocked_state");
    expect(prompt).toContain("Continuation ID: not provided");
    expect(prompt).toContain("Continue carefully.");
    expect(prompt).not.toContain("\u0000");
  });

  it("redacts common secret-shaped values from continuation context", () => {
    const prompt = buildResumePrompt({
      originalTask: "Investigate provider setup",
      userInstruction: "Do not reuse github_pat_1234567890abcdef.",
      resume: {
        eventId: "evt_secret",
        canResume: true,
        resumePrompt: "OPENAI_API_KEY=sk-proj-1234567890abcdef and GITHUB_TOKEN=ghp_1234567890abcdef were present in a bad log."
      }
    });

    expect(prompt).toContain("OPENAI_API_KEY=[redacted]");
    expect(prompt).toContain("GITHUB_TOKEN=[redacted]");
    expect(prompt).toContain("[redacted-token]");
    expect(prompt).not.toContain("sk-proj-1234567890abcdef");
    expect(prompt).not.toContain("ghp_1234567890abcdef");
    expect(prompt).not.toContain("github_pat_1234567890abcdef");
  });
});
