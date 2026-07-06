import type { AgentEvent } from "@ai-dev/shared";

export interface ResumableRunState {
  eventId: string;
  canResume: boolean;
  resumePrompt?: string;
  resumeReason?: string;
  resumeStrategy?: string;
  continuationId?: string;
}

export function getResumableRunState(events: AgentEvent[]): ResumableRunState | null {
  for (const event of [...events].reverse()) {
    const payload = asRecord(event.payload);
    if (!payload) {
      continue;
    }

    const canResume = payload.canResume === true;
    const blockedStatus = payload.status === "blocked" || payload.status === "needs_user_action";
    if (!canResume && !blockedStatus) {
      continue;
    }

    return {
      eventId: event.id,
      canResume,
      resumePrompt: compactString(payload.resumePrompt),
      resumeReason: compactString(payload.resumeReason),
      resumeStrategy: compactString(payload.resumeStrategy),
      continuationId: compactString(payload.continuationId, 160)
    };
  }

  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function compactString(value: unknown, maxLength = 280): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength - 1)}...` : trimmed;
}
