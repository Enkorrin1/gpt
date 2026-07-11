export type AutomationCommand = "runTests" | "commit" | "push" | "createPr" | "commitAndPush";

const OPTIONAL_POLITE_PREFIX = "(?:please\\s+)?";

const ENGLISH_COMMAND_PATTERNS: Record<AutomationCommand, RegExp[]> = {
  commitAndPush: [
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}commit\\s*(?:and|&|\\+|then)?\\s*push(?:\\s+changes)?$`),
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}push\\s+after\\s+commit$`)
  ],
  runTests: [
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}(?:run|start|execute)\\s+(?:the\\s+)?tests?$`),
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}(?:run|start|execute)\\s+(?:the\\s+)?test\\s+suite$`)
  ],
  commit: [
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}commit$`),
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}commit\\s+(?:changes|reviewed\\s+changes)$`),
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}create\\s+(?:a\\s+)?commit$`)
  ],
  push: [
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}push$`),
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}push\\s+(?:branch|changes|commit|commits)$`)
  ],
  createPr: [
    new RegExp(`^${OPTIONAL_POLITE_PREFIX}(?:create|open|draft)\\s+(?:a\\s+)?(?:pr|pull\\s+request)$`)
  ]
};

const RUSSIAN_COMMAND_PATTERNS: Record<AutomationCommand, RegExp[]> = {
  commitAndPush: [
    /^(?:сделай\s+)?(?:коммит|закоммить|закоммитить|закомить|закомитить)\s*(?:и|\+|&|затем|потом)?\s*(?:пуш|запушь|запушить)$/,
    /^(?:пуш|запушь|запушить)\s+после\s+(?:коммита|commit)$/
  ],
  runTests: [
    /^(?:запусти|запустить|прогони|прогнать|выполни|выполнить)\s+(?:все\s+)?(?:тест|тесты|tests?)$/
  ],
  commit: [
    /^(?:сделай|создай)?\s*(?:коммит|commit)$/,
    /^(?:закоммить|закоммитить|закомить|закомитить)(?:\s+изменения)?$/
  ],
  push: [
    /^(?:пуш|push)$/,
    /^(?:запушь|запушить)(?:\s+изменения|\s+ветку)?$/
  ],
  createPr: [
    /^(?:создай|создать|открой|открыть|сделай)\s+(?:pr|пр|pull\s+request|пулл?\s*-?\s*реквест)$/
  ]
};

const COMMAND_ORDER: AutomationCommand[] = ["commitAndPush", "runTests", "createPr", "commit", "push"];

export function detectAutomationCommand(value: string): AutomationCommand | null {
  const normalized = normalizeCommand(value);
  if (!normalized) {
    return null;
  }

  for (const command of COMMAND_ORDER) {
    const patterns = [...ENGLISH_COMMAND_PATTERNS[command], ...RUSSIAN_COMMAND_PATTERNS[command]];
    if (patterns.some((pattern) => pattern.test(normalized))) {
      return command;
    }
  }

  return null;
}

export function isCommitAndPushPrompt(value: string): boolean {
  return detectAutomationCommand(value) === "commitAndPush";
}

function normalizeCommand(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");
}
