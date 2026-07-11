import type { AutomationCommand } from "./automationCommands";

export type ComposerCommandState = "ready" | "blocked";

export interface ComposerCommandGateState {
  hasActiveTask: boolean;
  isRunning: boolean;
  canCommitTask: boolean;
  canPushTask: boolean;
  canCreatePr: boolean;
  canCommitAndPush: boolean;
}

export interface ComposerCommandDescriptor {
  command: AutomationCommand;
  enabled: boolean;
  state: ComposerCommandState;
  labelKey: string;
  titleKey: string;
}

type ComposerCommandDraft = Omit<ComposerCommandDescriptor, "state">;

export function buildComposerCommandDescriptors(gates: ComposerCommandGateState): ComposerCommandDescriptor[] {
  const descriptors: ComposerCommandDraft[] = [
    {
      command: "runTests",
      enabled: gates.hasActiveTask && !gates.isRunning,
      labelKey: "commandChips.runTests",
      titleKey: !gates.hasActiveTask
        ? "automation.taskMissingForCommand"
        : gates.isRunning
          ? "automation.runTestsBusy"
          : "commandChips.runTestsHint"
    },
    {
      command: "commit",
      enabled: gates.canCommitTask,
      labelKey: "commandChips.commit",
      titleKey: !gates.hasActiveTask
        ? "automation.taskMissingForCommand"
        : gates.canCommitTask
          ? "commandChips.commitHint"
          : "automation.commitCommandBlocked"
    },
    {
      command: "push",
      enabled: gates.canPushTask,
      labelKey: "commandChips.push",
      titleKey: !gates.hasActiveTask
        ? "automation.taskMissingForCommand"
        : gates.canPushTask
          ? "commandChips.pushHint"
          : "automation.pushCommandBlocked"
    },
    {
      command: "createPr",
      enabled: gates.canCreatePr,
      labelKey: "commandChips.createPr",
      titleKey: !gates.hasActiveTask
        ? "automation.taskMissingForCommand"
        : gates.canCreatePr
          ? "commandChips.createPrHint"
          : "automation.createPrCommandBlocked"
    },
    {
      command: "commitAndPush",
      enabled: gates.canCommitAndPush,
      labelKey: "commandChips.commitAndPush",
      titleKey: !gates.hasActiveTask
        ? "automation.taskMissing"
        : gates.canCommitAndPush
          ? "commandChips.commitAndPushHint"
          : "automation.commitPushCommandBlocked"
    }
  ];

  return descriptors.map((descriptor) => ({
    ...descriptor,
    state: descriptor.enabled ? "ready" : "blocked"
  }));
}
