export type AgentEventType =
  | "task.started"
  | "task.status"
  | "assistant.delta"
  | "tool.call"
  | "tool.result"
  | "command.output"
  | "file.changed"
  | "diff.ready"
  | "task.completed"
  | "task.failed";

export type AgentProgressStatus = "needs_user_action" | "tests_failed" | "retrying" | "blocked";
export type AgentResumeStrategy = "request_user_input" | "request_approval";

export interface AgentEvent<TPayload = Record<string, unknown>> {
  id: string;
  runId: string;
  type: AgentEventType;
  ts: string;
  message?: string;
  payload?: TPayload;
}

export type TaskRecordStatus = "queued" | "running" | "blocked" | "review" | "done" | "failed";
export type AgentRunStatus = "running" | "completed" | "failed";

export interface AgentContinuationMetadata {
  canResume?: boolean;
  resumeStrategy?: AgentResumeStrategy;
  resumeReason?: string;
  resumePrompt?: string;
  continuationId?: string;
}

export interface AgentTaskStatusPayload extends AgentContinuationMetadata {
  status: AgentProgressStatus;
  reason?: string;
  attempt?: number;
  nextAction?: string;
  canRetry?: boolean;
  test?: Record<string, unknown> | null;
}

export interface AgentTaskFailedPayload extends AgentContinuationMetadata {
  status?: AgentProgressStatus | TaskRecordStatus;
  reason?: string;
  changedFiles?: number;
  testsPassed?: boolean | null;
  permissionMode?: AgentPermissionMode;
  planner?: Record<string, unknown>;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  repoPath: string;
  repoName: string;
  model: string;
  status: TaskRecordStatus;
  activeRunId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  repoPath: string;
  repoName?: string;
  model: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  repoPath: string;
  repoName: string;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

export interface UpsertProjectRequest {
  repoPath: string;
  name?: string;
  repoName?: string;
}

export interface AgentRunRecord {
  id: string;
  taskId: string;
  repoPath: string;
  model: string;
  prompt: string;
  status: AgentRunStatus;
  startedAt: string;
  endedAt?: string;
  events: AgentEvent[];
}

export type AgentPermissionMode = "review" | "autopilot";

export interface StartAgentRunRequest {
  repoPath: string;
  task: string;
  model: string;
  taskId?: string;
  runTests?: boolean;
  permissionMode?: AgentPermissionMode;
}

export interface StartAgentRunResponse {
  runId: string;
  taskId: string;
}

export interface FileEditProposal {
  proposalId: string;
  runId: string;
  repoPath: string;
  filePath: string;
  summary: string;
  diff: string;
  replacement: string;
  baseContentSha256: string;
  replacementSha256: string;
  createdAt: string;
  requiresApproval: true;
  writesFile: false;
}

export interface ApplyFileEditProposalRequest {
  runId: string;
  proposalId: string;
}

export interface RejectFileEditProposalRequest {
  runId: string;
  proposalId: string;
}

export interface FileEditProposalActionResult {
  runId: string;
  proposalId: string;
  repoPath: string;
  filePath: string;
  status: "applied" | "rejected";
  updatedAt: string;
  gitStatus?: GitStatusSummary;
}

export type ModelProviderId = "openai" | "anthropic" | "local";
export type ProviderSecretSource = "environment" | "encrypted" | "missing";

export interface ProviderAuthStatus {
  provider: ModelProviderId;
  configured: boolean;
  source: ProviderSecretSource;
  envVar?: string;
  updatedAt?: string;
}

export interface PythonRuntimeStatus {
  command: string;
  available: boolean;
  version?: string;
  error?: string;
}

export interface ProviderSettingsSnapshot {
  defaultProvider: ModelProviderId;
  defaultModel: string;
  modelRoute: string;
  localBaseUrl?: string;
  encryptionAvailable: boolean;
  providers: ProviderAuthStatus[];
  python: PythonRuntimeStatus;
}

export interface SaveProviderSettingsRequest {
  defaultProvider: ModelProviderId;
  defaultModel: string;
  localBaseUrl?: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  clearOpenAIKey?: boolean;
  clearAnthropicKey?: boolean;
}

export type GitChangedFileStatus = "modified" | "added" | "deleted" | "renamed" | "untracked" | "conflicted" | "unknown";

export interface GitChangedFile {
  path: string;
  oldPath?: string;
  status: GitChangedFileStatus;
  additions: number;
  deletions: number;
}

export interface GitRemoteSummary {
  name: string;
  url: string;
}

export interface GitStatusSummary {
  repoPath: string;
  rootPath: string;
  repoName: string;
  isGitRepo: boolean;
  branch: string;
  upstream?: string;
  isDirty: boolean;
  changedFiles: GitChangedFile[];
  remote?: GitRemoteSummary;
  ahead: number;
  behind: number;
  error?: string;
}

export type GitDiffLineTone = "meta" | "hunk" | "context" | "added" | "removed";

export interface GitDiffLine {
  oldLineNumber?: number;
  newLineNumber?: number;
  text: string;
  tone: GitDiffLineTone;
}

export interface GitFileDiff {
  repoPath: string;
  filePath: string;
  oldPath?: string;
  isBinary: boolean;
  isTooLarge: boolean;
  raw: string;
  lines: GitDiffLine[];
  error?: string;
}

export type FileReviewStatus = "unreviewed" | "reviewed";

export interface FileReviewRecord {
  repoPath: string;
  filePath: string;
  status: FileReviewStatus;
  reviewedAt?: string;
  updatedAt: string;
}

export interface SetFileReviewRequest {
  repoPath: string;
  filePath: string;
  status: FileReviewStatus;
}

export interface CommitDraftRecord {
  taskId: string;
  repoPath: string;
  subject: string;
  body: string;
  updatedAt: string;
  isSaved: boolean;
}

export interface SaveCommitDraftRequest {
  taskId: string;
  repoPath: string;
  subject: string;
  body: string;
}

export interface CommitTaskRequest {
  taskId: string;
}

export interface CommitTaskResult {
  taskId: string;
  repoPath: string;
  commitSha: string;
  subject: string;
  body: string;
  committedFiles: string[];
  committedAt: string;
}

export interface CommitAndPushTaskRequest {
  taskId: string;
}

export interface CommitAndPushTaskResult {
  taskId: string;
  repoPath: string;
  branchName: string;
  remoteName: string;
  pushed: boolean;
  pushedAt: string;
  commit: CommitTaskResult | null;
  gitStatus: GitStatusSummary;
}

export interface CreateTaskBranchRequest {
  taskId: string;
}

export interface TaskBranchResult {
  taskId: string;
  repoPath: string;
  branchName: string;
  baseBranch?: string;
  created: boolean;
  switchedAt: string;
}

export type GitHubAuthSource = "environment" | "oauth";

export interface GitHubAuthStatus {
  configured: boolean;
  source?: GitHubAuthSource;
  accountLogin?: string;
  scopes: string[];
  updatedAt?: string;
  oauthClientConfigured: boolean;
  encryptionAvailable: boolean;
}

export interface GitHubDeviceFlowStartResult {
  flowId: string;
  userCode: string;
  verificationUri: string;
  expiresAt: string;
  intervalSeconds: number;
}

export type GitHubDeviceFlowPollState = "pending" | "authorized" | "slowDown" | "expired" | "denied" | "error";

export interface GitHubDeviceFlowPollResult {
  flowId: string;
  state: GitHubDeviceFlowPollState;
  intervalSeconds: number;
  message?: string;
  authStatus?: GitHubAuthStatus;
}

export interface GitHubRepositorySummary {
  host: string;
  owner: string;
  repo: string;
  remoteName: string;
  htmlUrl: string;
}

export type GitHubPullRequestBlocker =
  | "taskMissing"
  | "commitMissing"
  | "gitRepoMissing"
  | "remoteMissing"
  | "unsupportedRemote"
  | "authMissing"
  | "dirtyWorktree"
  | "detachedHead"
  | "defaultBranch"
  | "alreadyCreated";

export interface GitHubPullRequestReadiness {
  taskId: string;
  repoPath: string;
  owner?: string;
  repo?: string;
  host?: string;
  remoteName?: string;
  htmlUrl?: string;
  headBranch?: string;
  baseBranch?: string;
  suggestedBranch?: string;
  commitSha?: string;
  title: string;
  body: string;
  authConfigured: boolean;
  isReady: boolean;
  blockers: GitHubPullRequestBlocker[];
}

export interface CreatePullRequestRequest {
  taskId: string;
}

export interface GitHubPullRequestRecord {
  taskId: string;
  repoPath: string;
  owner: string;
  repo: string;
  number: number;
  title: string;
  url: string;
  state: string;
  draft: boolean;
  headBranch: string;
  baseBranch: string;
  createdAt: string;
}

export type GitHubPullRequestChecksState = "success" | "failure" | "pending" | "error" | "unknown";
export type GitHubPullRequestCheckKind = "status" | "checkRun";

export interface GitHubPullRequestCheckSummary {
  id: string;
  kind: GitHubPullRequestCheckKind;
  name: string;
  state: GitHubPullRequestChecksState;
  description?: string;
  url?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface GitHubPullRequestStatus {
  taskId: string;
  number: number;
  url: string;
  state: string;
  draft: boolean;
  headSha?: string;
  mergeable?: boolean;
  mergeableState?: string;
  checksState: GitHubPullRequestChecksState;
  statusesCount: number;
  checkRunsCount: number;
  failingChecksCount: number;
  pendingChecksCount: number;
  checks: GitHubPullRequestCheckSummary[];
  checkedAt: string;
}

export const agentEventTypes: AgentEventType[] = [
  "task.started",
  "task.status",
  "assistant.delta",
  "tool.call",
  "tool.result",
  "command.output",
  "file.changed",
  "diff.ready",
  "task.completed",
  "task.failed"
];

export function isAgentEvent(value: unknown): value is AgentEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Partial<AgentEvent>;
  return (
    typeof event.id === "string" &&
    typeof event.runId === "string" &&
    typeof event.ts === "string" &&
    typeof event.type === "string" &&
    agentEventTypes.includes(event.type as AgentEventType)
  );
}

export function parseAgentEventLine(line: string): AgentEvent | null {
  if (!line.trim()) {
    return null;
  }

  const parsed = JSON.parse(line) as unknown;
  if (!isAgentEvent(parsed)) {
    throw new Error(`Invalid agent event: ${line}`);
  }

  return parsed;
}
