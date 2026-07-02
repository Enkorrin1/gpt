import type {
  CommitDraftRecord,
  CommitTaskResult,
  GitHubPullRequestCheckSummary,
  GitHubPullRequestBlocker,
  GitHubPullRequestChecksState,
  GitHubPullRequestReadiness,
  GitHubPullRequestRecord,
  GitHubPullRequestStatus,
  GitHubRepositorySummary,
  GitStatusSummary,
  TaskRecord
} from "@ai-dev/shared";

const GITHUB_API_VERSION = "2026-03-10";
let oauthTokenProvider: (() => string | null) | undefined;

interface CreateDraftPullRequestInput {
  repository: GitHubRepositorySummary;
  title: string;
  body: string;
  headBranch: string;
  baseBranch: string;
}

interface GitHubPullRequestResponse {
  number?: unknown;
  html_url?: unknown;
  state?: unknown;
  draft?: unknown;
  title?: unknown;
  mergeable?: unknown;
  mergeable_state?: unknown;
  head?: unknown;
}

interface GitHubCombinedStatusResponse {
  state?: unknown;
  total_count?: unknown;
  statuses?: unknown;
}

interface GitHubStatusContextResponse {
  id?: unknown;
  context?: unknown;
  state?: unknown;
  description?: unknown;
  target_url?: unknown;
  updated_at?: unknown;
}

interface GitHubCheckRunsResponse {
  total_count?: unknown;
  check_runs?: unknown;
}

interface GitHubCheckRunResponse {
  id?: unknown;
  name?: unknown;
  status?: unknown;
  conclusion?: unknown;
  html_url?: unknown;
  details_url?: unknown;
  started_at?: unknown;
  completed_at?: unknown;
  output?: unknown;
}

function normalizeRepoName(repo: string): string {
  return repo.replace(/\.git$/i, "");
}

function slugifyTaskTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");

  return slug || "task";
}

function parseRemoteUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    const sshMatch = /^git@([^:]+):([^/]+)\/(.+)$/.exec(url);
    if (sshMatch) {
      return new URL(`ssh://git@${sshMatch[1]}/${sshMatch[2]}/${sshMatch[3]}`);
    }

    return null;
  }
}

export function parseGitHubRepository(gitStatus?: GitStatusSummary): GitHubRepositorySummary | null {
  if (!gitStatus?.remote?.url) {
    return null;
  }

  const parsed = parseRemoteUrl(gitStatus.remote.url);
  if (!parsed) {
    return null;
  }

  const [owner, repoWithSuffix] = parsed.pathname.replace(/^\/+/, "").split("/");
  if (!owner || !repoWithSuffix) {
    return null;
  }

  const repo = normalizeRepoName(repoWithSuffix);
  return {
    host: parsed.hostname,
    owner,
    repo,
    remoteName: gitStatus.remote.name,
    htmlUrl: `https://${parsed.hostname}/${owner}/${repo}`
  };
}

export function getGitHubTokenConfigured(): boolean {
  return Boolean((process.env.GITHUB_TOKEN || process.env.GH_TOKEN || oauthTokenProvider?.() || "").trim());
}

function getGitHubToken(): string {
  const token = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || oauthTokenProvider?.() || "").trim();
  if (!token) {
    throw new Error("GitHub token is not configured.");
  }

  return token;
}

export function setGitHubOAuthTokenProvider(provider: () => string | null): void {
  oauthTokenProvider = provider;
}

function buildPullRequestBody(task: TaskRecord, taskCommit: CommitTaskResult, draft: CommitDraftRecord | null, runId?: string): string {
  const draftBody = draft?.body.trim() || taskCommit.body.trim();
  const lines = [
    "## Summary",
    "",
    draftBody || `- ${task.title}`,
    "",
    "## Verification",
    "",
    "- Reviewed changed files in AI Developer Desktop.",
    `- Commit: ${taskCommit.commitSha.slice(0, 12)}`,
    "",
    "## Agent Trace",
    "",
    `Task: ${task.id}`,
    `Run ID: ${runId || "not recorded"}`,
    `Model: ${task.model}`
  ];

  return lines.join("\n");
}

export function buildTaskBranchName(task: TaskRecord): string {
  const suffix = task.id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(-8) || "task";
  return `ai-dev/${slugifyTaskTitle(task.title)}-${suffix}`;
}

function normalizeChecksState(value: unknown): GitHubPullRequestChecksState {
  return value === "success" || value === "failure" || value === "pending" || value === "error" ? value : "unknown";
}

function getPullRequestHeadSha(value: unknown): string | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const head = value as { sha?: unknown };
  return typeof head.sha === "string" && head.sha.trim() ? head.sha : undefined;
}

function getCheckRunDescription(value: unknown): string | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const output = value as { title?: unknown; summary?: unknown };
  if (typeof output.title === "string" && output.title.trim()) {
    return output.title;
  }

  return typeof output.summary === "string" && output.summary.trim() ? output.summary.slice(0, 160) : undefined;
}

function normalizeCheckRunState(status: unknown, conclusion: unknown): GitHubPullRequestChecksState {
  if (status !== "completed") {
    return "pending";
  }

  if (conclusion === "success" || conclusion === "neutral" || conclusion === "skipped") {
    return "success";
  }
  if (conclusion === "startup_failure") {
    return "error";
  }
  if (
    conclusion === "failure" ||
    conclusion === "cancelled" ||
    conclusion === "timed_out" ||
    conclusion === "action_required" ||
    conclusion === "stale"
  ) {
    return "failure";
  }

  return "unknown";
}

function summarizeStatuses(response: GitHubCombinedStatusResponse): GitHubPullRequestCheckSummary[] {
  const statuses = Array.isArray(response.statuses) ? response.statuses : [];
  return statuses.slice(0, 20).map((item, index) => {
    const status = item as GitHubStatusContextResponse;
    const state = normalizeChecksState(status.state);
    const name = typeof status.context === "string" && status.context.trim() ? status.context : `status-${index + 1}`;
    const id = typeof status.id === "number" || typeof status.id === "string" ? String(status.id) : `status-${index}-${name}`;

    return {
      id,
      kind: "status",
      name,
      state,
      description: typeof status.description === "string" && status.description.trim() ? status.description : undefined,
      url: typeof status.target_url === "string" && status.target_url.trim() ? status.target_url : undefined,
      completedAt: typeof status.updated_at === "string" ? status.updated_at : undefined
    };
  });
}

function summarizeCheckRuns(response: GitHubCheckRunsResponse): GitHubPullRequestCheckSummary[] {
  const checkRuns = Array.isArray(response.check_runs) ? response.check_runs : [];
  return checkRuns.slice(0, 20).map((item, index) => {
    const checkRun = item as GitHubCheckRunResponse;
    const name = typeof checkRun.name === "string" && checkRun.name.trim() ? checkRun.name : `check-run-${index + 1}`;
    const id = typeof checkRun.id === "number" || typeof checkRun.id === "string" ? String(checkRun.id) : `check-run-${index}-${name}`;
    const htmlUrl = typeof checkRun.html_url === "string" && checkRun.html_url.trim() ? checkRun.html_url : undefined;
    const detailsUrl = typeof checkRun.details_url === "string" && checkRun.details_url.trim() ? checkRun.details_url : undefined;

    return {
      id,
      kind: "checkRun",
      name,
      state: normalizeCheckRunState(checkRun.status, checkRun.conclusion),
      description: getCheckRunDescription(checkRun.output),
      url: htmlUrl ?? detailsUrl,
      startedAt: typeof checkRun.started_at === "string" ? checkRun.started_at : undefined,
      completedAt: typeof checkRun.completed_at === "string" ? checkRun.completed_at : undefined
    };
  });
}

function aggregateChecksState(checks: GitHubPullRequestCheckSummary[], fallback: GitHubPullRequestChecksState): GitHubPullRequestChecksState {
  if (checks.some((check) => check.state === "error")) {
    return "error";
  }
  if (checks.some((check) => check.state === "failure")) {
    return "failure";
  }
  if (checks.some((check) => check.state === "pending")) {
    return "pending";
  }
  if (checks.length > 0 && checks.every((check) => check.state === "success")) {
    return "success";
  }

  return fallback;
}

async function githubFetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${getGitHubToken()}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION
    }
  });
  const payload = (await response.json().catch(() => ({}))) as T & { message?: string };

  if (!response.ok) {
    throw new Error(typeof payload.message === "string" ? payload.message : `GitHub API returned ${response.status}`);
  }

  return payload;
}

export function buildPullRequestReadiness(input: {
  task: TaskRecord | null;
  gitStatus: GitStatusSummary;
  taskCommit: CommitTaskResult | null;
  draft: CommitDraftRecord | null;
  baseBranch?: string;
  headSha?: string;
  existingPullRequest?: GitHubPullRequestRecord | null;
  runId?: string;
}): GitHubPullRequestReadiness {
  const blockers: GitHubPullRequestBlocker[] = [];
  const repository = parseGitHubRepository(input.gitStatus);
  const taskId = input.task?.id ?? "";
  const repoPath = input.gitStatus.isGitRepo ? input.gitStatus.rootPath : input.gitStatus.repoPath;
  const suggestedBranch = input.task ? buildTaskBranchName(input.task) : undefined;
  const title = input.draft?.subject || input.taskCommit?.subject || input.task?.title || "";
  const body = input.task && input.taskCommit ? buildPullRequestBody(input.task, input.taskCommit, input.draft, input.runId) : "";

  if (!input.task) {
    blockers.push("taskMissing");
  }
  if (!input.gitStatus.isGitRepo) {
    blockers.push("gitRepoMissing");
  }
  if (!input.taskCommit) {
    blockers.push("commitMissing");
  }
  if (!input.gitStatus.remote?.url) {
    blockers.push("remoteMissing");
  }
  if (input.gitStatus.remote?.url && !repository) {
    blockers.push("unsupportedRemote");
  }
  if (repository && repository.host !== "github.com") {
    blockers.push("unsupportedRemote");
  }
  if (!getGitHubTokenConfigured()) {
    blockers.push("authMissing");
  }
  if (input.gitStatus.changedFiles.length > 0) {
    blockers.push("dirtyWorktree");
  }
  if (!input.gitStatus.branch || input.gitStatus.branch === "detached") {
    blockers.push("detachedHead");
  }
  if (input.baseBranch && input.gitStatus.branch === input.baseBranch) {
    blockers.push("defaultBranch");
  }
  if (input.existingPullRequest) {
    blockers.push("alreadyCreated");
  }

  return {
    taskId,
    repoPath,
    owner: repository?.owner,
    repo: repository?.repo,
    host: repository?.host,
    remoteName: repository?.remoteName,
    htmlUrl: repository?.htmlUrl,
    headBranch: input.gitStatus.branch,
    baseBranch: input.baseBranch,
    suggestedBranch,
    commitSha: input.headSha || input.taskCommit?.commitSha,
    title,
    body,
    authConfigured: getGitHubTokenConfigured(),
    isReady: blockers.length === 0,
    blockers
  };
}

export async function createGitHubDraftPullRequest(input: CreateDraftPullRequestInput): Promise<GitHubPullRequestRecord> {
  if (input.repository.host !== "github.com") {
    throw new Error("Only github.com remotes are supported in the MVP.");
  }

  const response = await fetch(`https://api.github.com/repos/${input.repository.owner}/${input.repository.repo}/pulls`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${getGitHubToken()}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": GITHUB_API_VERSION
    },
    body: JSON.stringify({
      title: input.title,
      body: input.body,
      head: input.headBranch,
      base: input.baseBranch,
      draft: true,
      maintainer_can_modify: true
    })
  });

  const payload = (await response.json().catch(() => ({}))) as GitHubPullRequestResponse & { message?: string };
  if (!response.ok) {
    throw new Error(typeof payload.message === "string" ? payload.message : `GitHub API returned ${response.status}`);
  }

  if (typeof payload.number !== "number" || typeof payload.html_url !== "string") {
    throw new Error("GitHub API returned an invalid pull request response.");
  }

  return {
    taskId: "",
    repoPath: "",
    owner: input.repository.owner,
    repo: input.repository.repo,
    number: payload.number,
    title: typeof payload.title === "string" ? payload.title : input.title,
    url: payload.html_url,
    state: typeof payload.state === "string" ? payload.state : "open",
    draft: typeof payload.draft === "boolean" ? payload.draft : true,
    headBranch: input.headBranch,
    baseBranch: input.baseBranch,
    createdAt: new Date().toISOString()
  };
}

export async function getGitHubPullRequestStatus(record: GitHubPullRequestRecord): Promise<GitHubPullRequestStatus> {
  const pullRequest = await githubFetchJson<GitHubPullRequestResponse>(
    `https://api.github.com/repos/${record.owner}/${record.repo}/pulls/${record.number}`
  );
  const headSha = getPullRequestHeadSha(pullRequest.head);
  const encodedRef = encodeURIComponent(headSha ?? record.headBranch);
  const [combinedStatus, checkRuns] = await Promise.all([
    githubFetchJson<GitHubCombinedStatusResponse>(
      `https://api.github.com/repos/${record.owner}/${record.repo}/commits/${encodedRef}/status`
    ).catch(() => ({ state: "unknown", total_count: 0, statuses: [] })),
    githubFetchJson<GitHubCheckRunsResponse>(
      `https://api.github.com/repos/${record.owner}/${record.repo}/commits/${encodedRef}/check-runs?per_page=20`
    ).catch(() => ({ total_count: 0, check_runs: [] }))
  ]);
  const checks = [...summarizeStatuses(combinedStatus), ...summarizeCheckRuns(checkRuns)];
  const checksState = aggregateChecksState(checks, normalizeChecksState(combinedStatus.state));

  return {
    taskId: record.taskId,
    number: record.number,
    url: typeof pullRequest.html_url === "string" ? pullRequest.html_url : record.url,
    state: typeof pullRequest.state === "string" ? pullRequest.state : record.state,
    draft: typeof pullRequest.draft === "boolean" ? pullRequest.draft : record.draft,
    headSha,
    mergeable: typeof pullRequest.mergeable === "boolean" ? pullRequest.mergeable : undefined,
    mergeableState: typeof pullRequest.mergeable_state === "string" ? pullRequest.mergeable_state : undefined,
    checksState,
    statusesCount: typeof combinedStatus.total_count === "number" ? combinedStatus.total_count : 0,
    checkRunsCount: typeof checkRuns.total_count === "number" ? checkRuns.total_count : 0,
    failingChecksCount: checks.filter((check) => check.state === "failure" || check.state === "error").length,
    pendingChecksCount: checks.filter((check) => check.state === "pending").length,
    checks,
    checkedAt: new Date().toISOString()
  };
}
