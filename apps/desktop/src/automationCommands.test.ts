import { describe, expect, it } from "vitest";
import { detectAutomationCommand, isCommitAndPushPrompt } from "./automationCommands";

describe("detectAutomationCommand", () => {
  it("recognizes English structured commands", () => {
    expect(detectAutomationCommand("run tests")).toBe("runTests");
    expect(detectAutomationCommand("execute the test suite")).toBe("runTests");
    expect(detectAutomationCommand("commit")).toBe("commit");
    expect(detectAutomationCommand("create a commit")).toBe("commit");
    expect(detectAutomationCommand("push")).toBe("push");
    expect(detectAutomationCommand("push branch")).toBe("push");
    expect(detectAutomationCommand("create PR")).toBe("createPr");
    expect(detectAutomationCommand("open pull request")).toBe("createPr");
    expect(detectAutomationCommand("commit and push")).toBe("commitAndPush");
    expect(detectAutomationCommand("Commit + Push")).toBe("commitAndPush");
    expect(detectAutomationCommand("push after commit")).toBe("commitAndPush");
  });

  it("recognizes Russian structured commands with real UTF-8 text", () => {
    expect(detectAutomationCommand("запусти тесты")).toBe("runTests");
    expect(detectAutomationCommand("прогони все тесты")).toBe("runTests");
    expect(detectAutomationCommand("коммит")).toBe("commit");
    expect(detectAutomationCommand("закоммить изменения")).toBe("commit");
    expect(detectAutomationCommand("пуш")).toBe("push");
    expect(detectAutomationCommand("запушь ветку")).toBe("push");
    expect(detectAutomationCommand("создай PR")).toBe("createPr");
    expect(detectAutomationCommand("открой пулл реквест")).toBe("createPr");
    expect(detectAutomationCommand("коммит и пуш")).toBe("commitAndPush");
    expect(detectAutomationCommand("закоммить и запушь")).toBe("commitAndPush");
  });

  it("does not treat normal task prompts as commands", () => {
    expect(detectAutomationCommand("fix the failing tests")).toBeNull();
    expect(detectAutomationCommand("implement commit message validation")).toBeNull();
    expect(detectAutomationCommand("explain how to commit and push manually")).toBeNull();
    expect(detectAutomationCommand("write docs about PR creation")).toBeNull();
    expect(detectAutomationCommand("explain how to create a PR template")).toBeNull();
    expect(detectAutomationCommand("подготовь план тестирования")).toBeNull();
    expect(detectAutomationCommand("покажи, как сделать коммит")).toBeNull();
    expect(detectAutomationCommand("объясни, как запустить тесты")).toBeNull();
    expect(detectAutomationCommand("почини пуш уведомления")).toBeNull();
    expect(detectAutomationCommand("РєРѕРјРјРёС‚ Рё РїСѓС€")).toBeNull();
  });
});

describe("isCommitAndPushPrompt", () => {
  it("keeps backward-compatible commit and push detection", () => {
    expect(isCommitAndPushPrompt("commit and push")).toBe(true);
    expect(isCommitAndPushPrompt("коммит и пуш")).toBe(true);
    expect(isCommitAndPushPrompt("run tests")).toBe(false);
  });
});
