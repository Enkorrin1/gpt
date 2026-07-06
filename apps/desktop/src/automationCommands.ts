const ENGLISH_COMMIT_PUSH_PATTERNS = [
  /\bcommit\b.*\bpush\b/,
  /\bpush\b.*\bcommit\b/
];

const RUSSIAN_COMMIT_WORD = "(?:закоммит(?:ь|ить)?|закоммить|закомит(?:ь|ить)?|коммит|коммитить|коммить|комит)";
const RUSSIAN_PUSH_WORD = "(?:запуш(?:ь|ить)?|запушить|пуш|пушить)";

const RUSSIAN_COMMIT_PUSH_PATTERNS = [
  new RegExp(`${RUSSIAN_COMMIT_WORD}.*${RUSSIAN_PUSH_WORD}`),
  new RegExp(`${RUSSIAN_PUSH_WORD}.*${RUSSIAN_COMMIT_WORD}`)
];

export function isCommitAndPushPrompt(value: string): boolean {
  const normalized = value.trim().toLowerCase().replaceAll("ё", "е").replace(/\s+/g, " ");
  if (!normalized) {
    return false;
  }

  return (
    ENGLISH_COMMIT_PUSH_PATTERNS.some((pattern) => pattern.test(normalized)) ||
    RUSSIAN_COMMIT_PUSH_PATTERNS.some((pattern) => pattern.test(normalized))
  );
}
