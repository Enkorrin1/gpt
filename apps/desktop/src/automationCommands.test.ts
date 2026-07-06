import { describe, expect, it } from "vitest";
import { isCommitAndPushPrompt } from "./automationCommands";

describe("isCommitAndPushPrompt", () => {
  it("recognizes English commit and push prompts", () => {
    expect(isCommitAndPushPrompt("commit and push")).toBe(true);
    expect(isCommitAndPushPrompt("Commit + Push")).toBe(true);
    expect(isCommitAndPushPrompt("push after commit")).toBe(true);
  });

  it("recognizes Russian commit and push prompts", () => {
    expect(isCommitAndPushPrompt("коммит и пуш")).toBe(true);
    expect(isCommitAndPushPrompt("закоммить и запушить")).toBe(true);
    expect(isCommitAndPushPrompt("запушь после коммита")).toBe(true);
  });

  it("does not recognize unrelated prompts or mojibake text", () => {
    expect(isCommitAndPushPrompt("run tests")).toBe(false);
    expect(isCommitAndPushPrompt("РєРѕРјРјРёС‚ Рё РїСѓС€")).toBe(false);
  });
});
