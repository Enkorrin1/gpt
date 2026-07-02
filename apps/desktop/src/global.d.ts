import type {
  AgentEvent,
  AgentRunRecord,
  ApplyFileEditProposalRequest,
  CommitAndPushTaskRequest,
  CommitAndPushTaskResult,
  CommitDraftRecord,
  CommitTaskRequest,
  CommitTaskResult,
  CreatePullRequestRequest,
  CreateTaskBranchRequest,
  CreateTaskRequest,
  FileEditProposalActionResult,
  FileReviewRecord,
  GitFileDiff,
  GitHubAuthStatus,
  GitHubDeviceFlowPollResult,
  GitHubDeviceFlowStartResult,
  GitHubPullRequestReadiness,
  GitHubPullRequestRecord,
  GitHubPullRequestStatus,
  GitStatusSummary,
  ProjectRecord,
  ProviderSettingsSnapshot,
  RejectFileEditProposalRequest,
  SaveCommitDraftRequest,
  SaveProviderSettingsRequest,
  SetFileReviewRequest,
  StartAgentRunRequest,
  StartAgentRunResponse,
  TaskBranchResult,
  TaskRecord,
  UpsertProjectRequest
} from "@ai-dev/shared";

interface DesktopApi {
  isMac: boolean;
  selectRepository: () => Promise<string | null>;
  getGitStatus: (repoPath: string) => Promise<GitStatusSummary>;
  getGitFileDiff: (repoPath: string, filePath: string) => Promise<GitFileDiff>;
  listProjects: () => Promise<ProjectRecord[]>;
  upsertProject: (request: UpsertProjectRequest) => Promise<ProjectRecord>;
  listTasks: () => Promise<TaskRecord[]>;
  createTask: (request: CreateTaskRequest) => Promise<TaskRecord>;
  listRuns: (taskId?: string) => Promise<AgentRunRecord[]>;
  listFileReviews: (repoPath: string) => Promise<FileReviewRecord[]>;
  setFileReview: (request: SetFileReviewRequest) => Promise<FileReviewRecord>;
  approveTask: (taskId: string) => Promise<TaskRecord>;
  getCommitDraft: (taskId: string) => Promise<CommitDraftRecord | null>;
  saveCommitDraft: (request: SaveCommitDraftRequest) => Promise<CommitDraftRecord>;
  getTaskCommit: (taskId: string) => Promise<CommitTaskResult | null>;
  commitTask: (request: CommitTaskRequest) => Promise<CommitTaskResult>;
  commitAndPushTask: (request: CommitAndPushTaskRequest) => Promise<CommitAndPushTaskResult>;
  createTaskBranch: (request: CreateTaskBranchRequest) => Promise<TaskBranchResult>;
  getPullRequest: (taskId: string) => Promise<GitHubPullRequestRecord | null>;
  getPullRequestReadiness: (taskId: string) => Promise<GitHubPullRequestReadiness>;
  createPullRequest: (request: CreatePullRequestRequest) => Promise<GitHubPullRequestRecord>;
  getPullRequestStatus: (taskId: string) => Promise<GitHubPullRequestStatus | null>;
  getGitHubAuthStatus: () => Promise<GitHubAuthStatus>;
  startGitHubDeviceFlow: () => Promise<GitHubDeviceFlowStartResult>;
  pollGitHubDeviceFlow: (flowId: string) => Promise<GitHubDeviceFlowPollResult>;
  clearGitHubAuth: () => Promise<GitHubAuthStatus>;
  getProviderSettings: () => Promise<ProviderSettingsSnapshot>;
  saveProviderSettings: (request: SaveProviderSettingsRequest) => Promise<ProviderSettingsSnapshot>;
  applyFileEditProposal: (request: ApplyFileEditProposalRequest) => Promise<FileEditProposalActionResult>;
  rejectFileEditProposal: (request: RejectFileEditProposalRequest) => Promise<FileEditProposalActionResult>;
  startAgentRun: (request: StartAgentRunRequest) => Promise<StartAgentRunResponse>;
  stopAgentRun: () => Promise<boolean>;
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
  onAgentEvent: (callback: (event: AgentEvent) => void) => () => void;
  onTasksChanged: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export {};
