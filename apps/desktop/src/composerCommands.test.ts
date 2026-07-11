import { describe, expect, it } from "vitest";
import { buildComposerCommandDescriptors, type ComposerCommandGateState } from "./composerCommands";

const baseGates: ComposerCommandGateState = {
  hasActiveTask: true,
  isRunning: false,
  canCommitTask: false,
  canPushTask: false,
  canCreatePr: false,
  canCommitAndPush: false
};

describe("buildComposerCommandDescriptors", () => {
  it("keeps command chip order and label keys stable", () => {
    const descriptors = buildComposerCommandDescriptors(baseGates);

    expect(descriptors.map((descriptor) => descriptor.command)).toEqual(["runTests", "commit", "push", "createPr", "commitAndPush"]);
    expect(descriptors.map((descriptor) => descriptor.labelKey)).toEqual([
      "commandChips.runTests",
      "commandChips.commit",
      "commandChips.push",
      "commandChips.createPr",
      "commandChips.commitAndPush"
    ]);
  });

  it("blocks every command with missing-task copy when no task is selected", () => {
    const descriptors = buildComposerCommandDescriptors({ ...baseGates, hasActiveTask: false });

    expect(descriptors).toMatchObject([
      { command: "runTests", enabled: false, state: "blocked", titleKey: "automation.taskMissingForCommand" },
      { command: "commit", enabled: false, state: "blocked", titleKey: "automation.taskMissingForCommand" },
      { command: "push", enabled: false, state: "blocked", titleKey: "automation.taskMissingForCommand" },
      { command: "createPr", enabled: false, state: "blocked", titleKey: "automation.taskMissingForCommand" },
      { command: "commitAndPush", enabled: false, state: "blocked", titleKey: "automation.taskMissing" }
    ]);
  });

  it("uses busy-run copy for the tests command during an active run", () => {
    const [runTests] = buildComposerCommandDescriptors({ ...baseGates, isRunning: true });

    expect(runTests).toMatchObject({
      command: "runTests",
      enabled: false,
      state: "blocked",
      titleKey: "automation.runTestsBusy"
    });
  });

  it("marks ready commands with hint copy when their guarded gates pass", () => {
    const descriptors = buildComposerCommandDescriptors({
      ...baseGates,
      canCommitTask: true,
      canPushTask: true,
      canCreatePr: true,
      canCommitAndPush: true
    });

    expect(descriptors).toMatchObject([
      { command: "runTests", enabled: true, state: "ready", titleKey: "commandChips.runTestsHint" },
      { command: "commit", enabled: true, state: "ready", titleKey: "commandChips.commitHint" },
      { command: "push", enabled: true, state: "ready", titleKey: "commandChips.pushHint" },
      { command: "createPr", enabled: true, state: "ready", titleKey: "commandChips.createPrHint" },
      { command: "commitAndPush", enabled: true, state: "ready", titleKey: "commandChips.commitAndPushHint" }
    ]);
  });

  it("keeps blocked git and PR actions tied to existing blocker copy", () => {
    const descriptors = buildComposerCommandDescriptors(baseGates);

    expect(descriptors.slice(1)).toMatchObject([
      { command: "commit", enabled: false, state: "blocked", titleKey: "automation.commitCommandBlocked" },
      { command: "push", enabled: false, state: "blocked", titleKey: "automation.pushCommandBlocked" },
      { command: "createPr", enabled: false, state: "blocked", titleKey: "automation.createPrCommandBlocked" },
      { command: "commitAndPush", enabled: false, state: "blocked", titleKey: "automation.commitPushCommandBlocked" }
    ]);
  });
});
