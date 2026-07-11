import {
  AtSign,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  Columns2,
  Code2,
  FileCode2,
  FileText,
  Filter,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitPullRequest,
  Lock,
  Minimize,
  MoreVertical,
  Play,
  Plus,
  Rows3,
  Save,
  Search,
  Send,
  Settings,
  Slash,
  Square,
  TerminalSquare,
  UploadCloud,
  Workflow,
  X,
  Zap
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AgentEvent,
  AgentPermissionMode,
  AgentRunRecord,
  CommitAndPushTaskResult,
  CommitDraftRecord,
  CommitTaskResult,
  FileEditProposal,
  FileEditProposalActionResult,
  FileReviewRecord,
  FileReviewStatus,
  GitDiffLine,
  GitFileDiff,
  GitHubAuthStatus,
  GitHubDeviceFlowStartResult,
  GitHubPullRequestReadiness,
  GitHubPullRequestRecord,
  GitHubPullRequestStatus,
  GitStatusSummary,
  ModelProviderId,
  ProviderAuthStatus,
  ProviderSettingsSnapshot,
  ProjectRecord,
  TaskRecord
} from "@ai-dev/shared";
import { detectAutomationCommand, type AutomationCommand } from "./automationCommands";
import { buildResumePrompt, getResumableRunState } from "./agentResume";

type RightTab = "diff" | "github";
type DiffViewMode = "unified" | "split";

interface ComposerCommandChip {
  command: AutomationCommand;
  enabled: boolean;
  Icon: typeof TerminalSquare;
  label: string;
  title: string;
}

interface TimelineItem {
  id: string;
  time: string;
  kind: "agent" | "reasoning" | "read" | "edit" | "run" | "final";
  title: string;
  detail?: string;
  file?: string;
  additions?: number;
  deletions?: number;
  terminal?: string[];
}

interface UiChangedFile {
  path: string;
  additions: number;
  deletions: number;
  expanded?: boolean;
}

interface PendingTestApproval {
  eventId: string;
  command: string[];
}

interface PendingEditApproval {
  eventId: string;
  proposal: FileEditProposal;
}

interface SplitDiffRow {
  id: string;
  tone: "context" | "changed" | "meta";
  oldLineNumber?: number;
  oldText?: string;
  oldTone?: GitDiffLine["tone"];
  newLineNumber?: number;
  newText?: string;
  newTone?: GitDiffLine["tone"];
  fullText?: string;
}

const modelOptionsByProvider: Record<ModelProviderId, string[]> = {
  openai: ["gpt-4.1", "gpt-5-codex", "gpt-5-mini"],
  anthropic: ["claude-sonnet", "claude-opus"],
  local: ["qwen2.5-coder", "codellama", "deepseek-coder"]
};

function providerLabel(provider: ModelProviderId): string {
  if (provider === "openai") {
    return "OpenAI";
  }
  if (provider === "anthropic") {
    return "Anthropic";
  }

  return "Local";
}

function getProviderAuthStatus(snapshot: ProviderSettingsSnapshot | undefined, provider: ModelProviderId): ProviderAuthStatus | undefined {
  return snapshot?.providers.find((item) => item.provider === provider);
}

function formatModelRoute(route: string): string {
  return route.replace("/", " / ");
}

const fallbackTaskTime = new Date().toISOString();

const fallbackTasks: TaskRecord[] = [
  {
    id: "oauth",
    title: "Add OAuth login with GitHub",
    description: "Implement OAuth flow, user model, and session handling.",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "running",
    activeRunId: "run_seed",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "auth-tests",
    title: "Add unit tests for auth service",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "queued",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "settings-api",
    title: "Refactor user settings API",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "queued",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "login-e2e",
    title: "Add E2E test for login flow",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "queued",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "auth-module",
    title: "Scaffold auth module",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "done",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "github-oauth-app",
    title: "Configure GitHub OAuth App",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "done",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  },
  {
    id: "env-oauth",
    title: "Add env vars for OAuth",
    repoPath: "~/Projects/acme/webapp",
    repoName: "acme/webapp",
    model: "gpt-4.1",
    status: "done",
    createdAt: fallbackTaskTime,
    updatedAt: fallbackTaskTime
  }
];
const timeline: TimelineItem[] = [
  {
    id: "start",
    time: "10:42:11",
    kind: "agent",
    title: "Agent started task",
    detail: "Add OAuth login with GitHub"
  },
  {
    id: "reasoning",
    time: "10:42:12",
    kind: "reasoning",
    title: "Reasoning",
    detail: "I'll implement GitHub OAuth login. Plan:\n1. Add OAuth strategy and config\n2. Create/lookup user on callback\n3. Persist session and protect routes\n4. Add tests"
  },
  {
    id: "read",
    time: "10:42:14",
    kind: "read",
    title: "Read file",
    file: "src/config/env.example"
  },
  {
    id: "edit-auth",
    time: "10:42:15",
    kind: "edit",
    title: "Edit file",
    file: "src/config/auth.ts",
    additions: 24,
    deletions: 6
  },
  {
    id: "test",
    time: "10:42:16",
    kind: "run",
    title: "Run",
    file: "npm test -- auth",
    terminal: [
      "PASS  tests/auth/oauth.test.ts (12.4s)",
      "PASS  tests/auth/session.test.ts (8.7s)",
      "Test Suites: 2 passed, 2 total",
      "Tests:      18 passed, 18 total",
      "Snapshots:  0 total",
      "Time:       21.112s",
      "Ran all test suites matching /auth/i."
    ]
  },
  {
    id: "edit-callback",
    time: "10:42:38",
    kind: "edit",
    title: "Edit file",
    file: "src/routes/auth.callback.ts",
    additions: 38,
    deletions: 4
  },
  {
    id: "build",
    time: "10:42:40",
    kind: "run",
    title: "Run",
    file: "npm run build",
    terminal: ["> webapp@1.0.0 build", "> tsc -b && vite build", "Build completed in 3.21s"]
  },
  {
    id: "done",
    time: "10:42:45",
    kind: "final",
    title: "Agent",
    detail: "OAuth login implementation complete. Added tests and verified build."
  }
];

const mockChangedFiles: UiChangedFile[] = [
  { path: "src/config/auth.ts", additions: 24, deletions: 6, expanded: true },
  { path: "src/routes/auth.callback.ts", additions: 38, deletions: 4 },
  { path: "src/services/user.ts", additions: 22, deletions: 3 },
  { path: "tests/auth/oauth.test.ts", additions: 120, deletions: 0 },
  { path: "tests/auth/session.test.ts", additions: 64, deletions: 0 },
  { path: ".env.example", additions: 4, deletions: 0 }
];

const diffLines = [
  { n: "10", text: "export const authConfig = {", tone: "context" },
  { n: "11", text: "  providers: [", tone: "context" },
  { n: "12", text: "    // existing email provider", tone: "removed" },
  { n: "13", text: "    EmailProvider({", tone: "removed" },
  { n: "14", text: "      /* ... */", tone: "removed" },
  { n: "15", text: "    }),", tone: "removed" },
  { n: "12", text: "    GitHubProvider({", tone: "added" },
  { n: "13", text: "      clientId: env.GITHUB_CLIENT_ID,", tone: "added" },
  { n: "14", text: "      deviceFlow: true,", tone: "added" },
  { n: "15", text: "      callbackURL: env.GITHUB_CALLBACK_URL,", tone: "added" },
  { n: "16", text: "      scope: ['user:email'],", tone: "added" },
  { n: "17", text: "    }),", tone: "added" },
  { n: "18", text: "  ],", tone: "context" },
  { n: "19", text: "  session: {", tone: "context" }
];

function fallbackDiffLines(): GitDiffLine[] {
  return diffLines.map((line) => ({
    oldLineNumber: Number.parseInt(line.n, 10),
    newLineNumber: Number.parseInt(line.n, 10),
    text: line.text,
    tone: line.tone === "removed" ? "removed" : line.tone === "added" ? "added" : "context"
  }));
}

function buildSplitDiffRows(lines: GitDiffLine[]): SplitDiffRow[] {
  const rows: SplitDiffRow[] = [];
  const pendingRemoved: GitDiffLine[] = [];

  const flushRemoved = () => {
    while (pendingRemoved.length > 0) {
      const removed = pendingRemoved.shift();
      if (!removed) {
        continue;
      }

      rows.push({
        id: `removed-${rows.length}-${removed.oldLineNumber ?? "x"}`,
        tone: "changed",
        oldLineNumber: removed.oldLineNumber,
        oldText: removed.text,
        oldTone: removed.tone
      });
    }
  };

  for (const line of lines) {
    if (line.tone === "removed") {
      pendingRemoved.push(line);
      continue;
    }

    if (line.tone === "added") {
      const removed = pendingRemoved.shift();
      rows.push({
        id: `changed-${rows.length}-${removed?.oldLineNumber ?? "x"}-${line.newLineNumber ?? "x"}`,
        tone: "changed",
        oldLineNumber: removed?.oldLineNumber,
        oldText: removed?.text,
        oldTone: removed?.tone,
        newLineNumber: line.newLineNumber,
        newText: line.text,
        newTone: line.tone
      });
      continue;
    }

    flushRemoved();

    if (line.tone === "meta" || line.tone === "hunk") {
      rows.push({
        id: `${line.tone}-${rows.length}-${line.text}`,
        tone: "meta",
        fullText: line.text
      });
      continue;
    }

    rows.push({
      id: `context-${rows.length}-${line.oldLineNumber ?? "x"}-${line.newLineNumber ?? "x"}`,
      tone: "context",
      oldLineNumber: line.oldLineNumber,
      oldText: line.text,
      oldTone: line.tone,
      newLineNumber: line.newLineNumber,
      newText: line.text,
      newTone: line.tone
    });
  }

  flushRemoved();
  return rows;
}

interface ProjectTreeItem {
  project: ProjectRecord;
  tasks: TaskRecord[];
}

function eventToTimelineItem(event: AgentEvent): TimelineItem {
  const date = new Date(event.ts);
  const time = Number.isNaN(date.getTime()) ? "--:--:--" : date.toLocaleTimeString([], { hour12: false });
  const payload = asRecord(event.payload);
  const status = typeof payload?.status === "string" ? payload.status : undefined;
  const kind =
    event.type === "command.output"
      ? "run"
      : event.type === "assistant.delta"
        ? "reasoning"
        : event.type === "task.completed" || status === "blocked" || status === "needs_user_action"
          ? "final"
          : "agent";

  return {
    id: event.id,
    time,
    kind,
    title: status ? `${event.type}: ${status}` : event.type,
    detail: event.message ?? (typeof payload?.nextAction === "string" ? payload.nextAction : undefined),
    terminal: event.type === "command.output" && event.message ? [event.message] : undefined
  };
}

function repoLabelFromPath(repoPath: string): string {
  if (!repoPath) {
    return "";
  }

  if (repoPath.startsWith("~")) {
    return "acme/webapp";
  }

  const normalized = repoPath.replace(/\\/g, "/").replace(/\/$/, "");
  return normalized.split("/").pop() || normalized;
}

function toUiChangedFiles(status?: GitStatusSummary): UiChangedFile[] {
  if (!status?.isGitRepo || status.changedFiles.length === 0) {
    return [];
  }

  return status.changedFiles.map((file, index) => ({
    path: file.path,
    additions: file.additions,
    deletions: file.deletions,
    expanded: index === 0
  }));
}

function fallbackProjectsFromTasks(tasks: TaskRecord[]): ProjectRecord[] {
  const byRepoPath = new Map<string, ProjectRecord>();

  for (const task of tasks) {
    const existing = byRepoPath.get(task.repoPath);
    if (existing && existing.updatedAt >= task.updatedAt) {
      continue;
    }

    const timestamp = task.updatedAt || task.createdAt;
    byRepoPath.set(task.repoPath, {
      id: `project_fallback_${task.repoPath}`,
      name: task.repoName || repoLabelFromPath(task.repoPath),
      repoPath: task.repoPath,
      repoName: task.repoName || repoLabelFromPath(task.repoPath),
      createdAt: task.createdAt,
      updatedAt: timestamp,
      lastOpenedAt: timestamp
    });
  }

  return [...byRepoPath.values()];
}

function buildProjectTree(projects: ProjectRecord[], tasks: TaskRecord[]): ProjectTreeItem[] {
  const tasksByRepoPath = new Map<string, TaskRecord[]>();
  for (const task of tasks) {
    const repoTasks = tasksByRepoPath.get(task.repoPath) ?? [];
    repoTasks.push(task);
    tasksByRepoPath.set(task.repoPath, repoTasks);
  }

  const projectByRepoPath = new Map<string, ProjectRecord>();
  for (const project of [...fallbackProjectsFromTasks(tasks), ...projects]) {
    projectByRepoPath.set(project.repoPath, project);
  }

  return [...projectByRepoPath.values()]
    .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt) || left.name.localeCompare(right.name))
    .map((project) => ({
      project,
      tasks: (tasksByRepoPath.get(project.repoPath) ?? []).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    }));
}

function getTaskAgeParts(value: string): { key: string; count: number } {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) {
    return { key: "time.minutesShort", count: 0 };
  }

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 60) {
    return { key: "time.minutesShort", count: Math.max(1, minutes) };
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 48) {
    return { key: "time.hoursShort", count: hours };
  }

  return { key: "time.daysShort", count: Math.floor(hours / 24) };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asStringArray(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : null;
}

function asFileEditProposal(value: unknown): FileEditProposal | null {
  const proposal = asRecord(value);
  if (
    !proposal ||
    typeof proposal.proposalId !== "string" ||
    typeof proposal.runId !== "string" ||
    typeof proposal.repoPath !== "string" ||
    typeof proposal.filePath !== "string" ||
    typeof proposal.summary !== "string" ||
    typeof proposal.diff !== "string" ||
    typeof proposal.replacement !== "string" ||
    typeof proposal.baseContentSha256 !== "string" ||
    typeof proposal.replacementSha256 !== "string" ||
    typeof proposal.createdAt !== "string" ||
    proposal.requiresApproval !== true ||
    proposal.writesFile !== false
  ) {
    return null;
  }

  return proposal as unknown as FileEditProposal;
}

function getHandledEditProposalIds(events: AgentEvent[]): Set<string> {
  const handled = new Set<string>();
  for (const event of events) {
    const payload = asRecord(event.payload);
    if (typeof payload?.proposalId === "string" && (payload.status === "applied" || payload.status === "rejected")) {
      handled.add(payload.proposalId);
      continue;
    }

    const metadata = asRecord(payload?.metadata);
    if (typeof metadata?.proposalId === "string" && (metadata.status === "applied" || metadata.status === "rejected")) {
      handled.add(metadata.proposalId);
    }
  }

  return handled;
}

function getPendingEditApprovals(events: AgentEvent[]): PendingEditApproval[] {
  const handled = getHandledEditProposalIds(events);
  const approvals: PendingEditApproval[] = [];
  for (const event of events) {
    if (event.type !== "tool.result") {
      continue;
    }

    const payload = asRecord(event.payload);
    if (payload?.name !== "file.edit_proposal") {
      continue;
    }

    const metadata = asRecord(payload.metadata);
    const proposal = asFileEditProposal(metadata?.proposal);
    if (proposal && !handled.has(proposal.proposalId)) {
      approvals.push({ eventId: event.id, proposal });
    }
  }

  return approvals;
}

function getPendingTestApproval(events: AgentEvent[]): PendingTestApproval | null {
  for (const event of [...events].reverse()) {
    if (event.type !== "tool.result") {
      continue;
    }

    const payload = asRecord(event.payload);
    if (payload?.name !== "tests.run") {
      continue;
    }

    const metadata = asRecord(payload.metadata);
    if (metadata?.skipped !== true) {
      return null;
    }

    const command = asStringArray(metadata.command);
    if (!command) {
      return null;
    }

    return { eventId: event.id, command };
  }

  return null;
}

function iconForTimeline(kind: TimelineItem["kind"]) {
  if (kind === "reasoning") {
    return <Workflow size={15} />;
  }
  if (kind === "read") {
    return <FileText size={15} />;
  }
  if (kind === "edit") {
    return <FileCode2 size={15} />;
  }
  if (kind === "run") {
    return <TerminalSquare size={15} />;
  }
  if (kind === "final") {
    return <Bot size={15} />;
  }
  return <Code2 size={15} />;
}

function WindowControls() {
  return (
    <div className="window-actions">
      <button type="button" aria-label="Minimize" onClick={() => void window.desktop?.minimizeWindow()}>
        <Minimize size={15} />
      </button>
      <button type="button" aria-label="Maximize" onClick={() => void window.desktop?.toggleMaximizeWindow()}>
        <Square size={13} />
      </button>
      <button type="button" aria-label="Close" onClick={() => void window.desktop?.closeWindow()}>
        <X size={16} />
      </button>
    </div>
  );
}

function TimelineRow({ item }: { item: TimelineItem }) {
  return (
    <article className={`timeline-row ${item.kind}`}>
      <time>{item.time}</time>
      <div className="timeline-marker">{iconForTimeline(item.kind)}</div>
      <div className="timeline-body">
        <div className="timeline-title">
          <strong>{item.title}</strong>
          {item.file ? <code>{item.file}</code> : null}
          {typeof item.additions === "number" ? <span className="change-add">+{item.additions}</span> : null}
          {typeof item.deletions === "number" ? <span className="change-del">-{item.deletions}</span> : null}
        </div>
        {item.detail ? <p>{item.detail}</p> : null}
        {item.terminal ? (
          <pre className="terminal-card">
            {item.terminal.map((line) => (
              <span key={line} className={line.startsWith("PASS") || line.startsWith("Build") ? "terminal-pass" : ""}>
                {line}
              </span>
            ))}
          </pre>
        ) : null}
      </div>
    </article>
  );
}

function TestApprovalCard({
  approval,
  disabled,
  approveLabel,
  runningLabel,
  onApprove
}: {
  approval: PendingTestApproval;
  disabled: boolean;
  approveLabel: string;
  runningLabel: string;
  onApprove: () => void;
}) {
  return (
    <section className="approval-card" aria-labelledby={`approval-${approval.eventId}`}>
      <div className="approval-icon">
        <TerminalSquare size={16} />
      </div>
      <div className="approval-content">
        <strong id={`approval-${approval.eventId}`}>tests.run</strong>
        <span>{approval.command.join(" ")}</span>
      </div>
      <button className="approval-button" type="button" disabled={disabled} onClick={onApprove}>
        <Play size={14} />
        {disabled ? runningLabel : approveLabel}
      </button>
    </section>
  );
}

function EditApprovalCard({
  approval,
  disabled,
  applyLabel,
  rejectLabel,
  applyingLabel,
  rejectingLabel,
  titleLabel,
  activeAction,
  onApply,
  onReject
}: {
  approval: PendingEditApproval;
  disabled: boolean;
  applyLabel: string;
  rejectLabel: string;
  applyingLabel: string;
  rejectingLabel: string;
  titleLabel: string;
  activeAction?: "apply" | "reject";
  onApply: () => void;
  onReject: () => void;
}) {
  const previewLines = approval.proposal.diff.split(/\r?\n/).slice(0, 10);

  return (
    <section className="approval-card edit-approval-card" aria-labelledby={`edit-approval-${approval.eventId}`}>
      <div className="approval-icon">
        <FileCode2 size={16} />
      </div>
      <div className="approval-content">
        <strong id={`edit-approval-${approval.eventId}`}>{titleLabel}</strong>
        <span>{approval.proposal.filePath}</span>
        <p>{approval.proposal.summary}</p>
        <pre className="proposal-diff-preview">
          {previewLines.map((line, index) => (
            <code key={`${approval.proposal.proposalId}-${index}`}>{line || " "}</code>
          ))}
        </pre>
      </div>
      <div className="approval-actions">
        <button className="approval-button secondary" type="button" disabled={disabled} onClick={onReject}>
          <X size={14} />
          {activeAction === "reject" ? rejectingLabel : rejectLabel}
        </button>
        <button className="approval-button" type="button" disabled={disabled} onClick={onApply}>
          <Check size={14} />
          {activeAction === "apply" ? applyingLabel : applyLabel}
        </button>
      </div>
    </section>
  );
}

export function App() {
  const { t } = useTranslation();
  const isDemoPreview = !window.desktop;
  const [repoPath, setRepoPath] = useState(isDemoPreview ? "~/Projects/acme/webapp" : "");
  const [gitStatus, setGitStatus] = useState<GitStatusSummary | undefined>();
  const [projects, setProjects] = useState<ProjectRecord[]>(() => (isDemoPreview ? fallbackProjectsFromTasks(fallbackTasks) : []));
  const [tasks, setTasks] = useState<TaskRecord[]>(() => (isDemoPreview ? fallbackTasks : []));
  const [activeTaskId, setActiveTaskId] = useState<string | undefined>(isDemoPreview ? "oauth" : undefined);
  const [expandedProjectPaths, setExpandedProjectPaths] = useState<Set<string>>(
    () => new Set(isDemoPreview ? fallbackProjectsFromTasks(fallbackTasks).map((project) => project.repoPath) : [])
  );
  const [runs, setRuns] = useState<AgentRunRecord[]>([]);
  const [rightTab, setRightTab] = useState<RightTab>("diff");
  const [diffViewMode, setDiffViewMode] = useState<DiffViewMode>("unified");
  const [agentPermissionMode, setAgentPermissionMode] = useState<AgentPermissionMode>("review");
  const [prompt, setPrompt] = useState("");
  const [liveEvents, setLiveEvents] = useState<AgentEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isContinuingRun, setIsContinuingRun] = useState(false);
  const [selectedDiffPath, setSelectedDiffPath] = useState<string | undefined>();
  const [fileDiff, setFileDiff] = useState<GitFileDiff | undefined>();
  const [fileReviews, setFileReviews] = useState<FileReviewRecord[]>([]);
  const [commitDraft, setCommitDraft] = useState<CommitDraftRecord | undefined>();
  const [taskCommit, setTaskCommit] = useState<CommitTaskResult | undefined>();
  const [pullRequestReadiness, setPullRequestReadiness] = useState<GitHubPullRequestReadiness | undefined>();
  const [pullRequest, setPullRequest] = useState<GitHubPullRequestRecord | undefined>();
  const [pullRequestStatus, setPullRequestStatus] = useState<GitHubPullRequestStatus | undefined>();
  const [githubAuthStatus, setGithubAuthStatus] = useState<GitHubAuthStatus | undefined>();
  const [githubDeviceFlow, setGithubDeviceFlow] = useState<GitHubDeviceFlowStartResult | undefined>();
  const [providerSettings, setProviderSettings] = useState<ProviderSettingsSnapshot | undefined>();
  const [commitSubject, setCommitSubject] = useState("");
  const [commitBody, setCommitBody] = useState("");
  const [settingsProvider, setSettingsProvider] = useState<ModelProviderId>("openai");
  const [settingsModel, setSettingsModel] = useState("gpt-4.1");
  const [settingsLocalBaseUrl, setSettingsLocalBaseUrl] = useState("http://localhost:11434");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [anthropicApiKey, setAnthropicApiKey] = useState("");
  const [clearOpenAIKey, setClearOpenAIKey] = useState(false);
  const [clearAnthropicKey, setClearAnthropicKey] = useState(false);
  const [isCommitDraftSaving, setIsCommitDraftSaving] = useState(false);
  const [isCommittingTask, setIsCommittingTask] = useState(false);
  const [isCommitAndPushing, setIsCommitAndPushing] = useState(false);
  const [isCreatingPullRequest, setIsCreatingPullRequest] = useState(false);
  const [isCreatingTaskBranch, setIsCreatingTaskBranch] = useState(false);
  const [isRefreshingPullRequestStatus, setIsRefreshingPullRequestStatus] = useState(false);
  const [isStartingGitHubAuth, setIsStartingGitHubAuth] = useState(false);
  const [isPollingGitHubAuth, setIsPollingGitHubAuth] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [commitDraftError, setCommitDraftError] = useState<string | undefined>();
  const [commitTaskError, setCommitTaskError] = useState<string | undefined>();
  const [pullRequestError, setPullRequestError] = useState<string | undefined>();
  const [githubAuthError, setGithubAuthError] = useState<string | undefined>();
  const [settingsError, setSettingsError] = useState<string | undefined>();
  const [resumeRunError, setResumeRunError] = useState<string | undefined>();
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [taskBranchError, setTaskBranchError] = useState<string | undefined>();
  const [commitDraftSavedAt, setCommitDraftSavedAt] = useState<string | undefined>();
  const [showCommitDialog, setShowCommitDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [isApprovingResult, setIsApprovingResult] = useState(false);
  const [editProposalAction, setEditProposalAction] = useState<{ proposalId: string; action: "apply" | "reject" } | undefined>();
  const [editProposalBatchAction, setEditProposalBatchAction] = useState<"apply" | "reject" | undefined>();
  const [editApprovalError, setEditApprovalError] = useState<string | undefined>();
  const [resultApprovalError, setResultApprovalError] = useState<string | undefined>();
  const [showSearch, setShowSearch] = useState(false);

  const loadRuns = useCallback(async (taskId = activeTaskId) => {
    if (!window.desktop || !taskId) {
      setRuns([]);
      return;
    }

    const nextRuns = await window.desktop.listRuns(taskId);
    setRuns(nextRuns);
  }, [activeTaskId]);

  const loadFileReviews = useCallback(async (repoRoot?: string) => {
    if (!window.desktop || !repoRoot) {
      setFileReviews([]);
      return;
    }

    const reviews = await window.desktop.listFileReviews(repoRoot);
    setFileReviews(reviews);
  }, []);

  const loadCommitDraft = useCallback(async (taskId?: string) => {
    if (!window.desktop || !taskId) {
      setCommitDraft(undefined);
      setCommitSubject("");
      setCommitBody("");
      setCommitDraftError(undefined);
      setCommitDraftSavedAt(undefined);
      return;
    }

    const draft = await window.desktop.getCommitDraft(taskId);
    setCommitDraft(draft ?? undefined);
    setCommitSubject(draft?.subject ?? "");
    setCommitBody(draft?.body ?? "");
    setCommitDraftError(undefined);
    setCommitDraftSavedAt(undefined);
  }, []);

  const loadTaskCommit = useCallback(async (taskId?: string) => {
    if (!window.desktop || !taskId) {
      setTaskCommit(undefined);
      setCommitTaskError(undefined);
      return;
    }

    const result = await window.desktop.getTaskCommit(taskId);
    setTaskCommit(result ?? undefined);
    setCommitTaskError(undefined);
  }, []);

  const loadPullRequestContext = useCallback(async (taskId?: string) => {
    if (!window.desktop || !taskId) {
      setPullRequestReadiness(undefined);
      setPullRequest(undefined);
      setPullRequestStatus(undefined);
      setPullRequestError(undefined);
      setTaskBranchError(undefined);
      return;
    }

    const [readiness, existingPullRequest] = await Promise.all([
      window.desktop.getPullRequestReadiness(taskId),
      window.desktop.getPullRequest(taskId)
    ]);
    setPullRequestReadiness(readiness);
    setPullRequest(existingPullRequest ?? undefined);
    setPullRequestStatus(undefined);
    setPullRequestError(undefined);
    setTaskBranchError(undefined);
  }, []);

  const loadGitHubAuthStatus = useCallback(async () => {
    if (!window.desktop) {
      setGithubAuthStatus(undefined);
      return;
    }

    const status = await window.desktop.getGitHubAuthStatus();
    setGithubAuthStatus(status);
  }, []);

  const loadProviderSettings = useCallback(async () => {
    if (!window.desktop) {
      setProviderSettings(undefined);
      return;
    }

    const settings = await window.desktop.getProviderSettings();
    setProviderSettings(settings);
  }, []);

  const loadProjects = useCallback(async () => {
    if (!window.desktop) {
      setProjects(fallbackProjectsFromTasks(tasks));
      return;
    }

    const nextProjects = await window.desktop.listProjects();
    setProjects(nextProjects);
  }, [tasks]);

  const loadTasks = useCallback(async () => {
    if (!window.desktop) {
      return;
    }

    const nextTasks = await window.desktop.listTasks();

    setTasks(nextTasks);
    setActiveTaskId((current) => {
      if (current && nextTasks.some((task) => task.id === current)) {
        return current;
      }

      return nextTasks[0]?.id;
    });
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    void loadGitHubAuthStatus();
  }, [loadGitHubAuthStatus]);

  useEffect(() => {
    void loadProviderSettings();
  }, [loadProviderSettings]);

  useEffect(() => {
    if (!window.desktop) {
      return;
    }

    const offAgentEvent = window.desktop.onAgentEvent((event) => {
      setLiveEvents((current) => {
        if (current.some((item) => item.id === event.id)) {
          return current;
        }

        return [...current, event];
      });
      if (event.type === "task.completed" || event.type === "task.failed") {
        setIsRunning(false);
      }
    });
    const offTasksChanged = window.desktop.onTasksChanged(() => {
      void loadTasks();
      void loadProjects();
      void loadRuns();
      void loadFileReviews(gitStatus?.isGitRepo ? gitStatus.rootPath : undefined);
      void loadPullRequestContext(activeTaskId);
      void loadGitHubAuthStatus();
      void loadProviderSettings();
    });

    return () => {
      offAgentEvent();
      offTasksChanged();
    };
  }, [activeTaskId, gitStatus?.isGitRepo, gitStatus?.rootPath, loadFileReviews, loadGitHubAuthStatus, loadProjects, loadProviderSettings, loadPullRequestContext, loadRuns, loadTasks]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    void loadFileReviews(gitStatus?.isGitRepo ? gitStatus.rootPath : undefined);
  }, [gitStatus?.isGitRepo, gitStatus?.rootPath, loadFileReviews]);

  const activeTask = useMemo(() => tasks.find((task) => task.id === activeTaskId), [activeTaskId, tasks]);
  const activeProjectPath = activeTask?.repoPath ?? gitStatus?.rootPath ?? repoPath;
  const projectTree = useMemo(() => buildProjectTree(projects, tasks), [projects, tasks]);

  useEffect(() => {
    void loadCommitDraft(activeTask?.id);
    void loadTaskCommit(activeTask?.id);
    void loadPullRequestContext(activeTask?.id);
    setResumeRunError(undefined);
  }, [activeTask?.id, loadCommitDraft, loadPullRequestContext, loadTaskCommit]);

  const storedRunEvents = useMemo(() => runs.flatMap((run) => run.events), [runs]);
  const activeRunEvents = useMemo(() => {
    const storedEventIds = new Set(storedRunEvents.map((event) => event.id));
    return [
      ...storedRunEvents,
      ...liveEvents.filter((event) => !storedEventIds.has(event.id) && (!activeTask?.activeRunId || event.runId === activeTask.activeRunId))
    ];
  }, [activeTask?.activeRunId, liveEvents, storedRunEvents]);
  const renderedTimeline = useMemo(() => {
    if (activeRunEvents.length > 0) {
      return activeRunEvents.map(eventToTimelineItem);
    }

    return isDemoPreview && activeTask?.id === "oauth" ? timeline : [];
  }, [activeRunEvents, activeTask?.id, isDemoPreview]);
  const pendingTestApproval = useMemo(() => getPendingTestApproval(activeRunEvents), [activeRunEvents]);
  const pendingEditApprovals = useMemo(() => getPendingEditApprovals(activeRunEvents), [activeRunEvents]);
  const resumableRunState = useMemo(() => getResumableRunState(activeRunEvents), [activeRunEvents]);
  const showResumeState = activeTask?.status === "blocked" || Boolean(resumableRunState);
  const resumePrompt = resumableRunState?.resumePrompt ?? t("resume.blockedHint");
  const resumeReason = resumableRunState?.resumeReason ?? t("resume.unknownReason");
  const canContinueBlockedRun = Boolean(window.desktop && activeTask && resumableRunState?.canResume && !isRunning && !isContinuingRun);
  const resumeActionTitle = canContinueBlockedRun
    ? t("resume.continueHint")
    : isRunning || isContinuingRun
      ? t("resume.busyHint")
      : t("resume.unavailableHint");
  const repoLabel = gitStatus?.isGitRepo ? gitStatus.repoName : repoLabelFromPath(repoPath) || t("repo.notSelected");
  const branchLabel = gitStatus?.isGitRepo ? gitStatus.branch : isDemoPreview ? "feature/enable-oauth" : t("repo.noBranch");
  const visibleChangedFiles = useMemo(() => {
    const gitChangedFiles = toUiChangedFiles(gitStatus);
    return isDemoPreview && gitChangedFiles.length === 0 ? mockChangedFiles : gitChangedFiles;
  }, [gitStatus, isDemoPreview]);
  const selectedDiffFile = useMemo(
    () => visibleChangedFiles.find((file) => file.path === selectedDiffPath) ?? visibleChangedFiles[0],
    [selectedDiffPath, visibleChangedFiles]
  );
  const reviewByPath = useMemo(() => new Map(fileReviews.map((review) => [review.filePath, review])), [fileReviews]);
  const selectedReviewStatus: FileReviewStatus = selectedDiffFile ? reviewByPath.get(selectedDiffFile.path)?.status ?? "unreviewed" : "unreviewed";
  const totalChangedFiles = visibleChangedFiles.length;
  const reviewedChangedCount = useMemo(
    () => visibleChangedFiles.filter((file) => reviewByPath.get(file.path)?.status === "reviewed").length,
    [reviewByPath, visibleChangedFiles]
  );
  const runningTaskCount = useMemo(() => tasks.filter((task) => task.status === "running").length, [tasks]);
  const blockedTaskCount = useMemo(() => tasks.filter((task) => task.status === "blocked").length, [tasks]);
  const allChangedFilesReviewed = totalChangedFiles > 0 && reviewedChangedCount === totalChangedFiles;
  const canApproveResult = Boolean(
    window.desktop &&
      gitStatus?.isGitRepo &&
      activeTask?.status === "review" &&
      allChangedFilesReviewed &&
      !isApprovingResult
  );
  const trimmedCommitSubject = commitSubject.trim();
  const commitDraftDirty =
    trimmedCommitSubject !== (commitDraft?.subject ?? "") || commitBody.trimEnd() !== (commitDraft?.body ?? "");
  const canSaveCommitDraft = Boolean(window.desktop && activeTask && trimmedCommitSubject && !taskCommit && !isCommitDraftSaving);
  const isCommitDraftSaved = Boolean(commitDraft?.isSaved && !commitDraftDirty);
  const canCommitTask = Boolean(
    window.desktop &&
      activeTask?.status === "done" &&
      gitStatus?.isGitRepo &&
      isCommitDraftSaved &&
      allChangedFilesReviewed &&
      !taskCommit &&
      !isCommittingTask
  );
  const canCreatePr = Boolean(pullRequestReadiness?.isReady && !pullRequest && !isCreatingPullRequest);
  const isGitHubAuthConfigured = githubAuthStatus?.configured ?? pullRequestReadiness?.authConfigured ?? false;
  const canStartGitHubDeviceFlow = Boolean(
    window.desktop &&
      !isGitHubAuthConfigured &&
      githubAuthStatus?.oauthClientConfigured &&
      githubAuthStatus?.encryptionAvailable &&
      !githubDeviceFlow &&
      !isStartingGitHubAuth
  );
  const canClearGitHubAuth = Boolean(window.desktop && githubAuthStatus?.source === "oauth");
  const githubAuthDetail = githubAuthStatus?.accountLogin
    ? t("github.authConnectedAs", { login: githubAuthStatus.accountLogin })
    : githubAuthStatus?.source === "environment"
      ? t("github.authEnvironmentHint")
      : !githubAuthStatus
        ? t("github.authHint")
        : !githubAuthStatus.oauthClientConfigured
          ? t("github.oauthClientMissing")
          : !githubAuthStatus.encryptionAvailable
            ? t("github.encryptionMissing")
            : t("github.authHint");
  const githubRepositoryLabel =
    pullRequestReadiness?.owner && pullRequestReadiness.repo
      ? `${pullRequestReadiness.owner}/${pullRequestReadiness.repo}`
      : t("github.remoteMissing");
  const githubTargetLabel =
    pullRequestReadiness?.headBranch && pullRequestReadiness.baseBranch
      ? `${pullRequestReadiness.headBranch} -> ${pullRequestReadiness.baseBranch}`
      : branchLabel;
  const pullRequestBlockers = pullRequestReadiness?.blockers ?? [];
  const needsTaskBranch = pullRequestBlockers.includes("defaultBranch") && Boolean(pullRequestReadiness?.suggestedBranch);
  const canCommitAndPush = Boolean(
    window.desktop &&
      activeTask &&
      gitStatus?.isGitRepo &&
      activeTask.status !== "running" &&
      !needsTaskBranch &&
      !isCommitAndPushing
  );
  const canPushTask = Boolean(
    window.desktop &&
      activeTask &&
      taskCommit &&
      gitStatus?.isGitRepo &&
      gitStatus.changedFiles.length === 0 &&
      activeTask.status !== "running" &&
      !needsTaskBranch &&
      !isCommitAndPushing
  );
  const composerCommandChips: ComposerCommandChip[] = [
    {
      command: "runTests",
      enabled: Boolean(activeTask && !isRunning),
      Icon: TerminalSquare,
      label: t("commandChips.runTests"),
      title: !activeTask
        ? t("automation.taskMissingForCommand")
        : isRunning
          ? t("automation.runTestsBusy")
          : t("commandChips.runTestsHint")
    },
    {
      command: "commit",
      enabled: canCommitTask,
      Icon: CheckCircle2,
      label: t("commandChips.commit"),
      title: !activeTask
        ? t("automation.taskMissingForCommand")
        : canCommitTask
          ? t("commandChips.commitHint")
          : t("automation.commitCommandBlocked")
    },
    {
      command: "push",
      enabled: canPushTask,
      Icon: UploadCloud,
      label: t("commandChips.push"),
      title: !activeTask
        ? t("automation.taskMissingForCommand")
        : canPushTask
          ? t("commandChips.pushHint")
          : t("automation.pushCommandBlocked")
    },
    {
      command: "createPr",
      enabled: canCreatePr,
      Icon: GitPullRequest,
      label: t("commandChips.createPr"),
      title: !activeTask
        ? t("automation.taskMissingForCommand")
        : canCreatePr
          ? t("commandChips.createPrHint")
          : t("automation.createPrCommandBlocked")
    },
    {
      command: "commitAndPush",
      enabled: canCommitAndPush,
      Icon: Zap,
      label: t("commandChips.commitAndPush"),
      title: !activeTask
        ? t("automation.taskMissing")
        : canCommitAndPush
          ? t("commandChips.commitAndPushHint")
          : t("automation.commitPushCommandBlocked")
    }
  ];
  const taskBranchReady =
    Boolean(pullRequestReadiness?.headBranch) &&
    !needsTaskBranch &&
    !pullRequestBlockers.includes("detachedHead") &&
    !pullRequestBlockers.includes("gitRepoMissing");
  const canCreateTaskBranch = Boolean(window.desktop && activeTask && needsTaskBranch && !isCreatingTaskBranch);
  const taskBranchLabel = needsTaskBranch
    ? pullRequestReadiness?.suggestedBranch ?? ""
    : pullRequestReadiness?.headBranch ?? branchLabel;
  const checksStateLabel = pullRequestStatus ? t(`github.checksState.${pullRequestStatus.checksState}`) : t("github.statusNotFetched");
  const checksTotalSignals = pullRequestStatus ? pullRequestStatus.statusesCount + pullRequestStatus.checkRunsCount : 0;
  const checksDetailLabel = pullRequestStatus
    ? t("github.checksDetail", {
        total: checksTotalSignals,
        failing: pullRequestStatus.failingChecksCount,
        pending: pullRequestStatus.pendingChecksCount
      })
    : t("github.statusNotFetched");
  const checkedAtLabel = pullRequestStatus?.checkedAt
    ? t("github.checkedAt", {
        time: new Date(pullRequestStatus.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      })
    : t("github.statusNotFetched");
  const visiblePullRequestChecks = pullRequestStatus?.checks.slice(0, 8) ?? [];
  const mergeStateLabel = pullRequestStatus?.mergeable === true
    ? t("github.mergeable")
    : pullRequestStatus?.mergeable === false
      ? t("github.conflicts")
      : t("github.mergeUnknown");
  const displayedDiffLines = gitStatus?.isGitRepo ? fileDiff?.lines ?? [] : isDemoPreview ? fallbackDiffLines() : [];
  const splitDiffRows = useMemo(() => buildSplitDiffRows(displayedDiffLines), [displayedDiffLines]);
  const hasBatchEditApprovals = pendingEditApprovals.length > 1;
  const aheadBehindLabel = gitStatus?.isGitRepo
    ? `${gitStatus.ahead} commits ahead, ${gitStatus.behind} behind`
    : "2 commits ahead of main";
  const repoConnectionLabel = gitStatus?.isGitRepo
    ? t("repo.connectedTo")
    : gitStatus?.isGitRepo === false
      ? t("repo.notGit")
      : repoPath
        ? t("repo.connectedTo")
        : t("repo.notSelected");
  const repoPathForAgent = gitStatus?.rootPath ?? (repoPath.startsWith("~") ? "D:/Project/GPT" : repoPath);
  const currentModelRoute = providerSettings?.modelRoute ?? "openai/gpt-4.1";
  const settingsModelListId = `model-options-${settingsProvider}`;
  const openaiStatus = getProviderAuthStatus(providerSettings, "openai");
  const anthropicStatus = getProviderAuthStatus(providerSettings, "anthropic");
  const selectedProviderStatus = getProviderAuthStatus(providerSettings, settingsProvider);
  const taskAgeLabel = useCallback((task: TaskRecord) => {
    const age = getTaskAgeParts(task.updatedAt);
    return t(age.key, { count: age.count });
  }, [t]);

  useEffect(() => {
    const firstPath = visibleChangedFiles[0]?.path;
    if (!firstPath) {
      setSelectedDiffPath(undefined);
      setFileDiff(undefined);
      return;
    }

    setSelectedDiffPath((current) => (current && visibleChangedFiles.some((file) => file.path === current) ? current : firstPath));
  }, [visibleChangedFiles]);

  useEffect(() => {
    if (!window.desktop || !gitStatus?.isGitRepo || !selectedDiffPath) {
      setFileDiff(undefined);
      return;
    }

    let cancelled = false;
    setIsDiffLoading(true);
    window.desktop
      .getGitFileDiff(gitStatus.rootPath, selectedDiffPath)
      .then((diff) => {
        if (!cancelled) {
          setFileDiff(diff);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFileDiff({
            repoPath: gitStatus.rootPath,
            filePath: selectedDiffPath,
            isBinary: false,
            isTooLarge: false,
            raw: "",
            lines: [],
            error: error instanceof Error ? error.message : t("diff.loadFailed")
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsDiffLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gitStatus?.isGitRepo, gitStatus?.rootPath, selectedDiffPath, t]);

  async function activateRepository(nextRepoPath: string, nextTaskId?: string) {
    setRepoPath(nextRepoPath);
    const status = await window.desktop?.getGitStatus(nextRepoPath);
    setGitStatus(status);

    const normalizedRepoPath = status?.isGitRepo ? status.rootPath : nextRepoPath;
    const normalizedRepoName = status?.isGitRepo ? status.repoName : repoLabelFromPath(nextRepoPath);
    if (window.desktop) {
      const project = await window.desktop.upsertProject({
        repoPath: normalizedRepoPath,
        repoName: normalizedRepoName,
        name: normalizedRepoName
      });
      setProjects((current) => [project, ...current.filter((item) => item.repoPath !== project.repoPath)]);
      setExpandedProjectPaths((current) => new Set([...current, project.repoPath]));
    }

    const preferredTask = nextTaskId ? tasks.find((task) => task.id === nextTaskId) : undefined;
    const firstTaskInProject = tasks.find((task) => task.repoPath === normalizedRepoPath || task.repoPath === nextRepoPath);
    setActiveTaskId(preferredTask?.id ?? firstTaskInProject?.id);
  }

  async function selectRepository() {
    const selected = await window.desktop?.selectRepository();
    if (selected) {
      await activateRepository(selected);
    }
  }

  async function selectTask(task: TaskRecord) {
    setActiveTaskId(task.id);
    if (task.repoPath !== activeProjectPath) {
      await activateRepository(task.repoPath, task.id);
    }
  }

  async function addTask() {
    const title = prompt.trim() || t("tasks.defaultTitle");

    if (!window.desktop) {
      const nextTask: TaskRecord = {
        id: `task_${Date.now()}`,
        title,
        repoPath,
        repoName: repoLabel,
        model: currentModelRoute,
        status: "queued",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setTasks((current) => [nextTask, ...current]);
      setActiveTaskId(nextTask.id);
      setPrompt("");
      return;
    }

    const task = await window.desktop.createTask({
      title,
      repoPath: repoPathForAgent,
      repoName: repoLabel,
      model: currentModelRoute
    });
    setTasks((current) => [task, ...current.filter((item) => item.id !== task.id)]);
    setActiveTaskId(task.id);
    setExpandedProjectPaths((current) => new Set([...current, task.repoPath]));
    await loadProjects();
    setPrompt("");
  }

  async function startRun() {
    const command = detectAutomationCommand(prompt);
    if (command) {
      await runAutomationCommand(command);
      return;
    }

    setIsRunning(true);
    setPullRequestError(undefined);

    if (!window.desktop) {
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_browser_${Date.now()}`,
          runId: "run_browser",
          type: "task.started",
          ts: new Date().toISOString(),
          message: t("feed.browserFallback")
        }
      ]);
      setIsRunning(false);
      return;
    }

    try {
      let taskId = activeTask?.id;
      let taskTitle = prompt.trim() || activeTask?.title || t("tasks.defaultTitle");

      if (!taskId) {
        const task = await window.desktop.createTask({
          title: taskTitle,
          repoPath: repoPathForAgent,
          repoName: repoLabel,
          model: currentModelRoute
        });
        taskId = task.id;
        taskTitle = task.title;
        setTasks((current) => [task, ...current.filter((item) => item.id !== task.id)]);
        setActiveTaskId(task.id);
        setExpandedProjectPaths((current) => new Set([...current, task.repoPath]));
      }

      const response = await window.desktop.startAgentRun({
        repoPath: repoPathForAgent,
        task: taskTitle,
        model: currentModelRoute,
        taskId,
        permissionMode: agentPermissionMode,
        runTests: agentPermissionMode === "autopilot"
      });
      setPrompt("");
      await loadTasks();
      await loadRuns(response.taskId);
    } catch (error) {
      setIsRunning(false);
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_start_failed_${Date.now()}`,
          runId: "run_start_failed",
          type: "task.failed",
          ts: new Date().toISOString(),
          message: error instanceof Error ? error.message : t("feed.startFailed")
        }
      ]);
    }
  }

  async function runAutomationCommand(command: AutomationCommand) {
    setCommitTaskError(undefined);
    setPullRequestError(undefined);

    switch (command) {
      case "runTests":
        await runTestsFromCommand();
        return;
      case "commit":
        if (!activeTask) {
          setCommitTaskError(t("automation.taskMissingForCommand"));
          return;
        }
        if (!canCommitTask) {
          setCommitTaskError(t("automation.commitCommandBlocked"));
          return;
        }
        await commitReviewedChanges();
        setPrompt("");
        return;
      case "push":
        if (!activeTask) {
          setCommitTaskError(t("automation.taskMissingForCommand"));
          return;
        }
        if (!canPushTask) {
          setCommitTaskError(t("automation.pushCommandBlocked"));
          return;
        }
        await commitAndPushChanges("pushCommand");
        return;
      case "createPr":
        if (!activeTask) {
          setPullRequestError(t("automation.taskMissingForCommand"));
          return;
        }
        if (!canCreatePr) {
          setPullRequestError(t("automation.createPrCommandBlocked"));
          return;
        }
        await createPullRequest();
        setPrompt("");
        return;
      case "commitAndPush":
        if (!activeTask) {
          setCommitTaskError(t("automation.taskMissing"));
          return;
        }
        if (!canCommitAndPush) {
          setCommitTaskError(t("automation.commitPushCommandBlocked"));
          return;
        }
        await commitAndPushChanges("chat");
        return;
    }
  }

  async function runTestsFromCommand() {
    if (!activeTask) {
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_command_failed_${Date.now()}`,
          runId: "run_command_failed",
          type: "task.failed",
          ts: new Date().toISOString(),
          message: t("automation.taskMissingForCommand")
        }
      ]);
      return;
    }

    if (isRunning) {
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_command_busy_${Date.now()}`,
          runId: activeTask.activeRunId ?? "run_command_busy",
          type: "task.failed",
          ts: new Date().toISOString(),
          message: t("automation.runTestsBusy")
        }
      ]);
      return;
    }

    setIsRunning(true);
    setPullRequestError(undefined);

    if (!window.desktop) {
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_browser_${Date.now()}`,
          runId: "run_browser",
          type: "task.started",
          ts: new Date().toISOString(),
          message: t("feed.browserFallback")
        }
      ]);
      setIsRunning(false);
      return;
    }

    try {
      const response = await window.desktop.startAgentRun({
        repoPath: activeTask.repoPath || repoPathForAgent,
        task: activeTask.title,
        model: currentModelRoute,
        taskId: activeTask.id,
        runTests: true,
        permissionMode: agentPermissionMode
      });
      setPrompt("");
      await loadTasks();
      await loadRuns(response.taskId);
    } catch (error) {
      setIsRunning(false);
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_command_tests_failed_${Date.now()}`,
          runId: activeTask.activeRunId ?? "run_command_tests_failed",
          type: "task.failed",
          ts: new Date().toISOString(),
          message: error instanceof Error ? error.message : t("feed.startFailed")
        }
      ]);
    }
  }

  async function continueBlockedRun() {
    if (!window.desktop || !activeTask || !resumableRunState?.canResume || isRunning || isContinuingRun) {
      return;
    }

    const taskContext = activeTask.description ? `${activeTask.title}\n\n${activeTask.description}` : activeTask.title;
    const continuationTask = buildResumePrompt({
      originalTask: taskContext,
      userInstruction: prompt,
      resume: resumableRunState
    });

    setIsRunning(true);
    setIsContinuingRun(true);
    setResumeRunError(undefined);
    setPullRequestError(undefined);

    try {
      const response = await window.desktop.startAgentRun({
        repoPath: activeTask.repoPath || repoPathForAgent,
        task: continuationTask,
        model: currentModelRoute,
        taskId: activeTask.id,
        runTests: true,
        permissionMode: agentPermissionMode
      });
      setPrompt("");
      setActiveTaskId(response.taskId);
      await loadTasks();
      await loadRuns(response.taskId);
    } catch (error) {
      const message = error instanceof Error ? error.message : t("resume.continueFailed");
      setIsRunning(false);
      setResumeRunError(message);
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_resume_failed_${Date.now()}`,
          runId: activeTask.activeRunId ?? "run_resume_failed",
          type: "task.failed",
          ts: new Date().toISOString(),
          message
        }
      ]);
    } finally {
      setIsContinuingRun(false);
    }
  }

  async function approveTestRun() {
    if (!window.desktop || !activeTask || !pendingTestApproval) {
      return;
    }

    setIsRunning(true);
    setPullRequestError(undefined);

    try {
      const response = await window.desktop.startAgentRun({
        repoPath: repoPathForAgent,
        task: activeTask.title,
        model: currentModelRoute,
        taskId: activeTask.id,
        runTests: true,
        permissionMode: agentPermissionMode
      });
      await loadTasks();
      await loadRuns(response.taskId);
    } catch (error) {
      setIsRunning(false);
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_approval_failed_${Date.now()}`,
          runId: "run_approval_failed",
          type: "task.failed",
          ts: new Date().toISOString(),
          message: error instanceof Error ? error.message : t("feed.startFailed")
        }
      ]);
    }
  }

  async function applyEditProposal(approval: PendingEditApproval) {
    if (!window.desktop) {
      return;
    }

    setEditApprovalError(undefined);
    setEditProposalAction({ proposalId: approval.proposal.proposalId, action: "apply" });
    try {
      const result = await window.desktop.applyFileEditProposal({
        runId: approval.proposal.runId,
        proposalId: approval.proposal.proposalId
      });
      if (result.gitStatus) {
        setGitStatus(result.gitStatus);
        setRepoPath(result.gitStatus.rootPath);
      } else {
        const status = await window.desktop.getGitStatus(result.repoPath);
        setGitStatus(status);
        setRepoPath(status.isGitRepo ? status.rootPath : result.repoPath);
      }
      setSelectedDiffPath(result.filePath);
      setRightTab("diff");
      await loadTasks();
      await loadRuns(activeTask?.id);
      await loadFileReviews(result.repoPath);
      await loadCommitDraft(activeTask?.id);
      await loadPullRequestContext(activeTask?.id);
    } catch (error) {
      setEditApprovalError(error instanceof Error ? error.message : t("approval.editApplyFailed"));
    } finally {
      setEditProposalAction(undefined);
    }
  }

  async function rejectEditProposal(approval: PendingEditApproval) {
    if (!window.desktop) {
      return;
    }

    setEditApprovalError(undefined);
    setEditProposalAction({ proposalId: approval.proposal.proposalId, action: "reject" });
    try {
      await window.desktop.rejectFileEditProposal({
        runId: approval.proposal.runId,
        proposalId: approval.proposal.proposalId
      });
      await loadRuns(activeTask?.id);
    } catch (error) {
      setEditApprovalError(error instanceof Error ? error.message : t("approval.editRejectFailed"));
    } finally {
      setEditProposalAction(undefined);
    }
  }

  async function applyAllEditProposals() {
    if (!window.desktop || pendingEditApprovals.length === 0) {
      return;
    }

    setEditApprovalError(undefined);
    setEditProposalBatchAction("apply");
    let lastResult: FileEditProposalActionResult | undefined;

    try {
      for (const approval of pendingEditApprovals) {
        setEditProposalAction({ proposalId: approval.proposal.proposalId, action: "apply" });
        lastResult = await window.desktop.applyFileEditProposal({
          runId: approval.proposal.runId,
          proposalId: approval.proposal.proposalId
        });
      }

      if (lastResult?.gitStatus) {
        setGitStatus(lastResult.gitStatus);
        setRepoPath(lastResult.gitStatus.rootPath);
      } else if (lastResult) {
        const status = await window.desktop.getGitStatus(lastResult.repoPath);
        setGitStatus(status);
        setRepoPath(status.isGitRepo ? status.rootPath : lastResult.repoPath);
      }

      if (lastResult) {
        setSelectedDiffPath(lastResult.filePath);
        setRightTab("diff");
        await loadFileReviews(lastResult.repoPath);
      }

      await loadTasks();
      await loadRuns(activeTask?.id);
      await loadCommitDraft(activeTask?.id);
      await loadPullRequestContext(activeTask?.id);
    } catch (error) {
      setEditApprovalError(error instanceof Error ? error.message : t("approval.editApplyFailed"));
    } finally {
      setEditProposalAction(undefined);
      setEditProposalBatchAction(undefined);
    }
  }

  async function rejectAllEditProposals() {
    if (!window.desktop || pendingEditApprovals.length === 0) {
      return;
    }

    setEditApprovalError(undefined);
    setEditProposalBatchAction("reject");

    try {
      for (const approval of pendingEditApprovals) {
        setEditProposalAction({ proposalId: approval.proposal.proposalId, action: "reject" });
        await window.desktop.rejectFileEditProposal({
          runId: approval.proposal.runId,
          proposalId: approval.proposal.proposalId
        });
      }

      await loadRuns(activeTask?.id);
    } catch (error) {
      setEditApprovalError(error instanceof Error ? error.message : t("approval.editRejectFailed"));
    } finally {
      setEditProposalAction(undefined);
      setEditProposalBatchAction(undefined);
    }
  }

  async function setSelectedFileReviewStatus(status: FileReviewStatus) {
    setResultApprovalError(undefined);

    if (!window.desktop || !gitStatus?.isGitRepo || !selectedDiffFile) {
      return;
    }

    try {
      const review = await window.desktop.setFileReview({
        repoPath: gitStatus.rootPath,
        filePath: selectedDiffFile.path,
        status
      });
      setFileReviews((current) => [
        review,
        ...current.filter((item) => !(item.repoPath === review.repoPath && item.filePath === review.filePath))
      ]);
    } catch (error) {
      setResultApprovalError(error instanceof Error ? error.message : t("review.updateFailed"));
    }
  }

  async function approveResult() {
    setResultApprovalError(undefined);

    if (!window.desktop || !activeTask || !canApproveResult) {
      return;
    }

    setIsApprovingResult(true);
    try {
      const task = await window.desktop.approveTask(activeTask.id);
      setTasks((current) => [task, ...current.filter((item) => item.id !== task.id)]);
      setActiveTaskId(task.id);
      await loadTasks();
    } catch (error) {
      setResultApprovalError(error instanceof Error ? error.message : t("review.approveFailed"));
    } finally {
      setIsApprovingResult(false);
    }
  }

  async function saveCommitDraft() {
    setCommitDraftError(undefined);
    setCommitDraftSavedAt(undefined);

    if (!window.desktop || !activeTask) {
      return;
    }

    const subject = commitSubject.trim();
    if (!subject) {
      setCommitDraftError(t("commit.subjectRequired"));
      return;
    }

    setIsCommitDraftSaving(true);
    try {
      const draft = await window.desktop.saveCommitDraft({
        taskId: activeTask.id,
        repoPath: gitStatus?.isGitRepo ? gitStatus.rootPath : activeTask.repoPath,
        subject,
        body: commitBody.trimEnd()
      });
      setCommitDraft(draft);
      setCommitSubject(draft.subject);
      setCommitBody(draft.body);
      setCommitDraftSavedAt(draft.updatedAt);
      await loadPullRequestContext(activeTask.id);
    } catch (error) {
      setCommitDraftError(error instanceof Error ? error.message : t("commit.saveFailed"));
    } finally {
      setIsCommitDraftSaving(false);
    }
  }

  async function commitReviewedChanges() {
    setCommitTaskError(undefined);

    if (!window.desktop || !activeTask || !canCommitTask) {
      return;
    }

    setIsCommittingTask(true);
    try {
      const result = await window.desktop.commitTask({ taskId: activeTask.id });
      setTaskCommit(result);
      setShowCommitDialog(false);
      setPullRequestError(undefined);
      setRepoPath(result.repoPath);

      const status = await window.desktop.getGitStatus(result.repoPath);
      setGitStatus(status);
      await loadTasks();
      await loadProjects();
      await loadPullRequestContext(activeTask.id);
    } catch (error) {
      setCommitTaskError(error instanceof Error ? error.message : t("commit.commitFailed"));
    } finally {
      setIsCommittingTask(false);
    }
  }

  async function commitAndPushChanges(source: "button" | "chat" | "pushCommand" = "button") {
    setCommitTaskError(undefined);
    setPullRequestError(undefined);

    if (!window.desktop || !activeTask || !canCommitAndPush) {
      if (!activeTask) {
        setCommitTaskError(t("automation.taskMissing"));
      }
      return;
    }

    setIsCommitAndPushing(true);
    try {
      const result: CommitAndPushTaskResult = await window.desktop.commitAndPushTask({ taskId: activeTask.id });
      if (result.commit) {
        setTaskCommit(result.commit);
      }
      setGitStatus(result.gitStatus);
      setRepoPath(result.gitStatus.rootPath);
      setPrompt("");
      setLiveEvents((current) => [
        ...current,
        {
          id: `evt_commit_push_${Date.now()}`,
          runId: activeTask.activeRunId ?? `automation_${Date.now()}`,
          type: "task.completed",
          ts: new Date().toISOString(),
          message:
            source === "pushCommand"
              ? t("automation.pushCompleted", { branch: result.branchName })
              : t("automation.commitPushCompleted", { branch: result.branchName }),
          payload: {
            source,
            branchName: result.branchName,
            remoteName: result.remoteName,
            commitSha: result.commit?.commitSha
          }
        }
      ]);
      await loadTasks();
      await loadProjects();
      await loadFileReviews(result.repoPath);
      await loadCommitDraft(activeTask.id);
      await loadPullRequestContext(activeTask.id);
      if (pullRequest) {
        await refreshPullRequestStatus(activeTask.id);
      }
    } catch (error) {
      setCommitTaskError(error instanceof Error ? error.message : t("automation.commitPushFailed"));
    } finally {
      setIsCommitAndPushing(false);
    }
  }

  async function stopRun() {
    await window.desktop?.stopAgentRun();
    setIsRunning(false);
  }

  async function createPullRequest() {
    setPullRequestError(undefined);

    if (!window.desktop || !activeTask || !canCreatePr) {
      return;
    }

    setIsCreatingPullRequest(true);
    try {
      const record = await window.desktop.createPullRequest({ taskId: activeTask.id });
      setPullRequest(record);
      await loadPullRequestContext(activeTask.id);
      await refreshPullRequestStatus(activeTask.id);
    } catch (error) {
      setPullRequestError(error instanceof Error ? error.message : t("github.createFailed"));
    } finally {
      setIsCreatingPullRequest(false);
    }
  }

  async function createTaskBranch() {
    setTaskBranchError(undefined);

    if (!window.desktop || !activeTask || !canCreateTaskBranch) {
      return;
    }

    setIsCreatingTaskBranch(true);
    try {
      const branch = await window.desktop.createTaskBranch({ taskId: activeTask.id });
      setRepoPath(branch.repoPath);
      const status = await window.desktop.getGitStatus(branch.repoPath);
      setGitStatus(status);
      await loadProjects();
      await loadPullRequestContext(activeTask.id);
    } catch (error) {
      setTaskBranchError(error instanceof Error ? error.message : t("github.branchCreateFailed"));
    } finally {
      setIsCreatingTaskBranch(false);
    }
  }

  async function startGitHubAuth() {
    setGithubAuthError(undefined);

    if (!window.desktop || !canStartGitHubDeviceFlow) {
      return;
    }

    setIsStartingGitHubAuth(true);
    try {
      const flow = await window.desktop.startGitHubDeviceFlow();
      setGithubDeviceFlow(flow);
    } catch (error) {
      setGithubAuthError(error instanceof Error ? error.message : t("github.authStartFailed"));
    } finally {
      setIsStartingGitHubAuth(false);
    }
  }

  async function pollGitHubAuth() {
    setGithubAuthError(undefined);

    if (!window.desktop || !githubDeviceFlow) {
      return;
    }

    setIsPollingGitHubAuth(true);
    try {
      const result = await window.desktop.pollGitHubDeviceFlow(githubDeviceFlow.flowId);
      if (result.state === "authorized") {
        if (result.authStatus) {
          setGithubAuthStatus(result.authStatus);
        }
        setGithubDeviceFlow(undefined);
        await loadPullRequestContext(activeTask?.id);
        return;
      }

      if (result.state === "pending") {
        setGithubAuthError(t("github.authPending"));
        return;
      }

      if (result.state === "slowDown") {
        setGithubDeviceFlow((current) => current ? { ...current, intervalSeconds: result.intervalSeconds } : current);
        setGithubAuthError(t("github.authSlowDown"));
        return;
      }

      if (result.state === "expired") {
        setGithubDeviceFlow(undefined);
        setGithubAuthError(t("github.authExpired"));
        return;
      }

      if (result.state === "denied") {
        setGithubDeviceFlow(undefined);
        setGithubAuthError(t("github.authDenied"));
        return;
      }

      setGithubAuthError(result.message ?? t("github.authPollFailed"));
    } catch (error) {
      setGithubAuthError(error instanceof Error ? error.message : t("github.authPollFailed"));
    } finally {
      setIsPollingGitHubAuth(false);
    }
  }

  async function clearGitHubAuth() {
    setGithubAuthError(undefined);

    if (!window.desktop || !canClearGitHubAuth) {
      return;
    }

    try {
      const status = await window.desktop.clearGitHubAuth();
      setGithubAuthStatus(status);
      setGithubDeviceFlow(undefined);
      await loadPullRequestContext(activeTask?.id);
    } catch (error) {
      setGithubAuthError(error instanceof Error ? error.message : t("github.disconnectFailed"));
    }
  }

  function openSettingsDialog() {
    const settings = providerSettings;
    setSettingsProvider(settings?.defaultProvider ?? "openai");
    setSettingsModel(settings?.defaultModel ?? "gpt-4.1");
    setSettingsLocalBaseUrl(settings?.localBaseUrl ?? "http://localhost:11434");
    setOpenaiApiKey("");
    setAnthropicApiKey("");
    setClearOpenAIKey(false);
    setClearAnthropicKey(false);
    setSettingsError(undefined);
    setSettingsSaved(false);
    setShowSettingsDialog(true);
    void loadProviderSettings();
  }

  async function saveProviderSettings() {
    setSettingsError(undefined);
    setSettingsSaved(false);

    if (!window.desktop) {
      return;
    }

    const model = settingsModel.trim();
    if (!model) {
      setSettingsError(t("settings.modelRequired"));
      return;
    }

    setIsSavingSettings(true);
    try {
      const settings = await window.desktop.saveProviderSettings({
        defaultProvider: settingsProvider,
        defaultModel: model,
        localBaseUrl: settingsLocalBaseUrl.trim(),
        openaiApiKey: openaiApiKey.trim() || undefined,
        anthropicApiKey: anthropicApiKey.trim() || undefined,
        clearOpenAIKey,
        clearAnthropicKey
      });
      setProviderSettings(settings);
      setOpenaiApiKey("");
      setAnthropicApiKey("");
      setClearOpenAIKey(false);
      setClearAnthropicKey(false);
      setSettingsSaved(true);
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : t("settings.saveFailed"));
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function refreshPullRequestStatus(taskId = activeTask?.id, options?: { silent?: boolean }) {
    setPullRequestError(undefined);

    if (!window.desktop || !taskId) {
      return;
    }

    if (!options?.silent) {
      setIsRefreshingPullRequestStatus(true);
    }
    try {
      const status = await window.desktop.getPullRequestStatus(taskId);
      setPullRequestStatus(status ?? undefined);
    } catch (error) {
      setPullRequestError(error instanceof Error ? error.message : t("github.statusFailed"));
    } finally {
      if (!options?.silent) {
        setIsRefreshingPullRequestStatus(false);
      }
    }
  }

  useEffect(() => {
    if (!window.desktop || !pullRequest || rightTab !== "github") {
      return;
    }

    const interval = window.setInterval(() => {
      void refreshPullRequestStatus(pullRequest.taskId, { silent: true });
    }, 45000);

    return () => window.clearInterval(interval);
  }, [pullRequest?.taskId, pullRequest?.number, rightTab]);

  return (
    <main className="app-frame">
      <header className="titlebar">
        <div className="titlebar-left">
          {window.desktop?.isMac ? (
            <div className="traffic-lights" aria-hidden="true">
              <span className="traffic red" />
              <span className="traffic yellow" />
              <span className="traffic green" />
            </div>
          ) : null}
          <strong>AI Developer Desktop</strong>
        </div>

        <div className="titlebar-center">
          <button className="select-chip" type="button" onClick={selectRepository}>
            <span>{t("chrome.repository")}</span>
            <strong>{repoLabel}</strong>
            <ChevronDown size={14} />
          </button>
          <div className="select-chip wide branch-chip" aria-label={`${t("chrome.branch")}: ${branchLabel}`}>
            <span>{t("chrome.branch")}</span>
            <strong>{branchLabel}</strong>
            <GitBranch size={14} />
          </div>
        </div>

        <div className="titlebar-right">
          <span className="model-label">{t("workspace.model")}</span>
          <button className="model-select" type="button" onClick={openSettingsDialog}>
            {formatModelRoute(currentModelRoute)}
            <ChevronDown size={15} />
          </button>
          <div className={`agent-mode-toggle ${agentPermissionMode}`} role="group" aria-label={t("automation.modeLabel")}>
            <button
              className={agentPermissionMode === "review" ? "active" : ""}
              type="button"
              onClick={() => setAgentPermissionMode("review")}
            >
              <Lock size={13} />
              {t("automation.reviewMode")}
            </button>
            <button
              className={agentPermissionMode === "autopilot" ? "active" : ""}
              type="button"
              onClick={() => setAgentPermissionMode("autopilot")}
            >
              <Zap size={13} />
              {t("automation.autopilotMode")}
            </button>
          </div>
          <button className="square-button" type="button" aria-label={t("settings.title")} onClick={openSettingsDialog}>
            <Settings size={18} />
          </button>
          <button className="create-pr-top" type="button" disabled={!canCreatePr} onClick={() => void createPullRequest()}>
            {pullRequest ? t("github.prCreated") : isCreatingPullRequest ? t("github.creatingPr") : t("actions.createPr")}
          </button>
          <WindowControls />
        </div>
      </header>

      <section className="repo-strip">
        <span className={`connection-dot ${gitStatus?.isGitRepo === false ? "disconnected" : ""}`} />
        <span>{repoConnectionLabel}</span>
        <button className="repo-path" type="button" onClick={selectRepository}>
          {repoPath || t("repo.select")}
        </button>
        <GitBranch size={15} />
        <span>{branchLabel}</span>
        {gitStatus?.error ? <span className="repo-error">{gitStatus.error}</span> : null}
      </section>

      <section className="main-grid">
        <aside className="tasks-panel panel">
          <div className="panel-header">
            <h2>{t("projects.title")}</h2>
            <div className="header-actions">
              <button className="small-button text-button" type="button" onClick={addTask}>
                <Plus size={16} />
                {t("tasks.new")}
              </button>
              <button className="small-button" type="button" aria-label={t("projects.add")} onClick={selectRepository}>
                <FolderPlus size={16} />
              </button>
              <button className="small-button" type="button" aria-label={t("tasks.filter")}>
                <Filter size={16} />
              </button>
              <button className="small-button" type="button" aria-label={t("tasks.search")} onClick={() => setShowSearch((value) => !value)}>
                <Search size={16} />
              </button>
            </div>
          </div>

          {showSearch ? <input className="task-search" autoFocus placeholder={t("tasks.searchPlaceholder")} /> : null}

          <div className="project-tree">
            {projectTree.length > 0 ? (
              projectTree.map(({ project, tasks: projectTasks }) => {
                const expanded = expandedProjectPaths.has(project.repoPath);
                const visibleProjectTasks = expanded ? projectTasks : projectTasks.slice(0, 5);
                const hiddenTaskCount = Math.max(0, projectTasks.length - visibleProjectTasks.length);
                const activeProject = project.repoPath === activeProjectPath;

                return (
                  <section key={project.repoPath} className={`project-group ${activeProject ? "active" : ""}`}>
                    <button className="project-row" type="button" onClick={() => void activateRepository(project.repoPath)}>
                      {activeProject ? <FolderOpen size={17} /> : <Folder size={17} />}
                      <span>{project.name}</span>
                      <small>{projectTasks.length}</small>
                    </button>

                    <div className="project-task-list">
                      {visibleProjectTasks.length > 0 ? (
                        visibleProjectTasks.map((task) => (
                          <button
                            key={task.id}
                            className={`project-task-row ${task.id === activeTaskId ? "active" : ""} ${task.status}`}
                            type="button"
                            onClick={() => void selectTask(task)}
                          >
                            <span>{task.title}</span>
                            <time>{taskAgeLabel(task)}</time>
                          </button>
                        ))
                      ) : (
                        <div className="project-empty">{t("projects.noTasks")}</div>
                      )}

                      {hiddenTaskCount > 0 ? (
                        <button
                          className="project-more"
                          type="button"
                          onClick={() => setExpandedProjectPaths((current) => new Set([...current, project.repoPath]))}
                        >
                          {t("projects.showMore", { count: hiddenTaskCount })}
                        </button>
                      ) : null}
                    </div>
                  </section>
                );
              })
            ) : (
              <div className="project-empty-panel">
                <strong>{t("projects.emptyTitle")}</strong>
                <span>{t("projects.emptyDescription")}</span>
                <button className="small-button text-button" type="button" onClick={selectRepository}>
                  <FolderPlus size={16} />
                  {t("projects.add")}
                </button>
              </div>
            )}
          </div>
        </aside>

        <section className="execution-panel panel">
          <div className="panel-header execution-header">
            <h2>{t("feed.title")}</h2>
            <div className="header-actions">
              <span className="live-pill">
                <span />
                {t("feed.live")}
              </span>
              <button className="small-button text-only" type="button" onClick={() => setLiveEvents([])}>
                {t("feed.clear")}
              </button>
              <button className="small-button" type="button" aria-label="More">
                <MoreVertical size={16} />
              </button>
            </div>
          </div>

          <div className="timeline">
            {renderedTimeline.length > 0 ? (
              renderedTimeline.map((item) => <TimelineRow key={item.id} item={item} />)
            ) : (
              <div className="timeline-empty">{t("feed.noEvents")}</div>
            )}
            {showResumeState ? (
              <section className={`resume-card ${resumableRunState?.canResume ? "resumable" : "blocked"}`}>
                <div className="resume-icon">
                  <Workflow size={16} />
                </div>
                <div className="resume-content">
                  <strong>{resumableRunState?.canResume ? t("resume.resumableTitle") : t("resume.blockedTitle")}</strong>
                  <p>{resumePrompt}</p>
                  <span>{t("resume.reason", { reason: resumeReason })}</span>
                </div>
                {resumableRunState?.canResume ? (
                  <button
                    className="resume-action"
                    type="button"
                    disabled={!canContinueBlockedRun}
                    title={resumeActionTitle}
                    onClick={() => void continueBlockedRun()}
                  >
                    {isContinuingRun ? t("resume.continuingAction") : t("resume.continueAction")}
                  </button>
                ) : null}
              </section>
            ) : null}
            {resumeRunError ? <div className="resume-error">{resumeRunError}</div> : null}
            {pendingTestApproval ? (
              <TestApprovalCard
                approval={pendingTestApproval}
                disabled={isRunning}
                approveLabel={t("approval.approve")}
                runningLabel={t("approval.running")}
                onApprove={() => void approveTestRun()}
              />
            ) : null}
            {hasBatchEditApprovals ? (
              <section className="approval-batch-card" aria-label={t("approval.pendingEdits", { count: pendingEditApprovals.length })}>
                <div>
                  <strong>{t("approval.pendingEdits", { count: pendingEditApprovals.length })}</strong>
                  <span>{t("approval.batchHint")}</span>
                </div>
                <div className="approval-actions">
                  <button
                    className="approval-button secondary"
                    type="button"
                    disabled={Boolean(editProposalAction || editProposalBatchAction)}
                    onClick={() => void rejectAllEditProposals()}
                  >
                    <X size={14} />
                    {editProposalBatchAction === "reject" ? t("approval.rejectingAllEdits") : t("approval.rejectAllEdits")}
                  </button>
                  <button
                    className="approval-button"
                    type="button"
                    disabled={Boolean(editProposalAction || editProposalBatchAction)}
                    onClick={() => void applyAllEditProposals()}
                  >
                    <Check size={14} />
                    {editProposalBatchAction === "apply" ? t("approval.applyingAllEdits") : t("approval.applyAllEdits")}
                  </button>
                </div>
              </section>
            ) : null}
            {pendingEditApprovals.map((approval) => {
              const activeAction = editProposalAction?.proposalId === approval.proposal.proposalId ? editProposalAction.action : undefined;
              return (
                <EditApprovalCard
                  key={approval.proposal.proposalId}
                  approval={approval}
                  disabled={Boolean(editProposalAction || editProposalBatchAction)}
                  applyLabel={t("approval.applyEdit")}
                  rejectLabel={t("approval.rejectEdit")}
                  applyingLabel={t("approval.applyingEdit")}
                  rejectingLabel={t("approval.rejectingEdit")}
                  titleLabel={t("approval.proposedEdit")}
                  activeAction={activeAction}
                  onApply={() => void applyEditProposal(approval)}
                  onReject={() => void rejectEditProposal(approval)}
                />
              );
            })}
            {editApprovalError ? <div className="timeline-error">{editApprovalError}</div> : null}
          </div>

          <div className="agent-composer">
            <div className="composer-command-strip" role="group" aria-label={t("commandChips.groupLabel")}>
              {composerCommandChips.map(({ command, enabled, Icon, label, title }) => (
                <button
                  key={command}
                  className={`command-chip ${enabled ? "" : "is-disabled"}`}
                  type="button"
                  aria-disabled={!enabled}
                  aria-label={title}
                  title={title}
                  onClick={() => void runAutomationCommand(command)}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="composer-input-row">
              <input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={t("composer.askPlaceholder")} />
              <button type="button" aria-label="@ mention">
                <AtSign size={15} />
              </button>
              <button type="button" aria-label="Slash command">
                <Slash size={15} />
              </button>
              <button className="send-button" type="button" onClick={isRunning ? stopRun : startRun}>
                {isRunning ? <Square size={14} /> : <Send size={15} />}
              </button>
            </div>
          </div>
        </section>

        <aside className="inspector-panel panel">
          <div className="tabs">
            <button className={rightTab === "diff" ? "active" : ""} type="button" onClick={() => setRightTab("diff")}>
              {t("diff.title")}
            </button>
            <button className={rightTab === "github" ? "active" : ""} type="button" onClick={() => setRightTab("github")}>
              GitHub
            </button>
          </div>

          <div className="inspector-scroll">
            {rightTab === "diff" ? (
              <>
                <h3>{t("diff.changes", { count: visibleChangedFiles.length })}</h3>
                <div className="diff-card">
                  <div className="diff-file-header">
                    <FileCode2 size={15} />
                    <strong>{selectedDiffFile?.path ?? t("diff.noFileSelected")}</strong>
                    <div className="diff-view-toggle" role="group" aria-label={t("diff.viewMode")}>
                      <button
                        className={diffViewMode === "unified" ? "active" : ""}
                        type="button"
                        onClick={() => setDiffViewMode("unified")}
                      >
                        <Rows3 size={13} />
                        <span>{t("diff.unified")}</span>
                      </button>
                      <button
                        className={diffViewMode === "split" ? "active" : ""}
                        type="button"
                        onClick={() => setDiffViewMode("split")}
                      >
                        <Columns2 size={13} />
                        <span>{t("diff.split")}</span>
                      </button>
                    </div>
                    <button
                      className={`review-toggle ${selectedReviewStatus}`}
                      type="button"
                      disabled={!gitStatus?.isGitRepo || !selectedDiffFile}
                      onClick={() => void setSelectedFileReviewStatus(selectedReviewStatus === "reviewed" ? "unreviewed" : "reviewed")}
                    >
                      {selectedReviewStatus === "reviewed" ? <Check size={13} /> : <Circle size={13} />}
                      {selectedReviewStatus === "reviewed" ? t("review.markUnreviewed") : t("review.markReviewed")}
                    </button>
                    <ChevronDown size={15} />
                  </div>
                  {isDiffLoading ? <div className="diff-state">{t("diff.loading")}</div> : null}
                  {fileDiff?.error ? <div className="diff-state error">{fileDiff.error}</div> : null}
                  {fileDiff?.isBinary ? <div className="diff-state">{t("diff.binary")}</div> : null}
                  {fileDiff?.isTooLarge ? <div className="diff-state">{t("diff.truncated")}</div> : null}
                  {!isDiffLoading && !fileDiff?.error && !fileDiff?.isBinary && displayedDiffLines.length === 0 ? (
                    <div className="diff-state">{t("diff.empty")}</div>
                  ) : null}
                  {!fileDiff?.error && !fileDiff?.isBinary ? (
                    diffViewMode === "unified" ? (
                      <div className="code-diff">
                        {displayedDiffLines.map((line, index) => (
                          <div key={`${line.oldLineNumber ?? ""}-${line.newLineNumber ?? ""}-${index}`} className={`code-line ${line.tone}`}>
                            <span>{line.tone === "meta" || line.tone === "hunk" ? "" : line.oldLineNumber ?? ""}</span>
                            <span>{line.tone === "meta" || line.tone === "hunk" ? "" : line.newLineNumber ?? ""}</span>
                            <code>{line.text}</code>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="split-diff">
                        <div className="split-diff-head">
                          <span>{t("diff.before")}</span>
                          <span>{t("diff.after")}</span>
                        </div>
                        {splitDiffRows.map((row) =>
                          row.tone === "meta" ? (
                            <div key={row.id} className="split-diff-row meta">
                              <code>{row.fullText}</code>
                            </div>
                          ) : (
                            <div key={row.id} className={`split-diff-row ${row.tone}`}>
                              <div className={`split-cell ${row.oldTone ?? "empty"}`}>
                                <span>{row.oldLineNumber ?? ""}</span>
                                <code>{row.oldText ?? ""}</code>
                              </div>
                              <div className={`split-cell ${row.newTone ?? "empty"}`}>
                                <span>{row.newLineNumber ?? ""}</span>
                                <code>{row.newText ?? ""}</code>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )
                  ) : null}
                </div>

                <div className="changed-file-list">
                  {visibleChangedFiles.map((file) => {
                    const reviewStatus = reviewByPath.get(file.path)?.status ?? "unreviewed";

                    return (
                      <button
                        key={file.path}
                        className={`changed-file-row ${file.path === selectedDiffFile?.path ? "active" : ""}`}
                        type="button"
                        onClick={() => setSelectedDiffPath(file.path)}
                      >
                        <span>
                          <FileText size={14} />
                          {file.path}
                        </span>
                        <small>
                          <span className={`file-review-pill ${reviewStatus}`}>
                            {reviewStatus === "reviewed" ? <Check size={12} /> : <Circle size={12} />}
                            {t(`review.${reviewStatus}`)}
                          </span>
                          <span className="change-add">+{file.additions}</span>
                          <span className="change-del">-{file.deletions}</span>
                          <ChevronDown size={14} />
                        </small>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            <section className="github-section">
              <h3>GitHub</h3>
              <div className="branch-line">
                <GitBranch size={22} />
                <div>
                  <span>{githubRepositoryLabel}</span>
                  <small>{t("github.target")} {githubTargetLabel}</small>
                </div>
              </div>

              <div className={`check-card github-gate ${pullRequestReadiness?.owner ? "ready" : "blocked"}`}>
                {pullRequestReadiness?.owner ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{pullRequestReadiness?.owner ? t("github.remoteReady") : t("github.remoteMissing")}</strong>
                  <span>{pullRequestReadiness?.htmlUrl ?? t("github.remoteHint")}</span>
                </div>
              </div>

              <div className={`check-card github-gate ${isGitHubAuthConfigured ? "ready" : "blocked"}`}>
                {isGitHubAuthConfigured ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{isGitHubAuthConfigured ? t("github.authReady") : t("github.authMissing")}</strong>
                  <span>{githubAuthDetail}</span>
                </div>
                {canClearGitHubAuth ? (
                  <button type="button" onClick={() => void clearGitHubAuth()}>
                    {t("github.disconnect")}
                  </button>
                ) : !isGitHubAuthConfigured ? (
                  <button type="button" disabled={!canStartGitHubDeviceFlow} onClick={() => void startGitHubAuth()}>
                    {isStartingGitHubAuth ? t("github.connecting") : t("github.connect")}
                  </button>
                ) : null}
              </div>

              {githubDeviceFlow ? (
                <div className="github-device-flow">
                  <div>
                    <span>{t("github.deviceCode")}</span>
                    <strong>{githubDeviceFlow.userCode}</strong>
                  </div>
                  <a href={githubDeviceFlow.verificationUri} target="_blank" rel="noreferrer">
                    {t("github.openDevicePage")}
                  </a>
                  <button type="button" disabled={isPollingGitHubAuth} onClick={() => void pollGitHubAuth()}>
                    {isPollingGitHubAuth ? t("github.checkingAuth") : t("github.checkAuth")}
                  </button>
                </div>
              ) : null}

              {githubAuthError ? <div className="review-error">{githubAuthError}</div> : null}

              <div className={`check-card github-gate ${taskBranchReady ? "ready" : "blocked"}`}>
                {taskBranchReady ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{taskBranchReady ? t("github.branchReady") : t("github.branchRequired")}</strong>
                  <span>{taskBranchLabel}</span>
                </div>
                {needsTaskBranch ? (
                  <button type="button" disabled={!canCreateTaskBranch} onClick={() => void createTaskBranch()}>
                    {isCreatingTaskBranch ? t("github.creatingBranch") : t("github.createBranch")}
                  </button>
                ) : null}
              </div>

              <div className={`check-card github-gate ${taskCommit ? "ready" : "blocked"}`}>
                {taskCommit ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{taskCommit ? t("github.commitReady") : t("github.commitMissing")}</strong>
                  <span>{taskCommit ? taskCommit.commitSha.slice(0, 12) : t("github.commitHint")}</span>
                </div>
              </div>

              <div className={`check-card github-gate ${pullRequestReadiness?.isReady ? "ready" : "blocked"}`}>
                {pullRequestReadiness?.isReady ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{pullRequestReadiness?.isReady ? t("github.prReady") : t("github.prBlocked")}</strong>
                  <span>{githubTargetLabel}</span>
                </div>
              </div>

              <div className={`check-card review-gate ${allChangedFilesReviewed ? "ready" : "blocked"}`}>
                {allChangedFilesReviewed ? <CheckCircle2 size={20} /> : <CircleDot size={20} />}
                <div>
                  <strong>{allChangedFilesReviewed ? t("review.allReviewed") : t("review.needsReview")}</strong>
                  <span>{t("review.progress", { reviewed: reviewedChangedCount, total: totalChangedFiles })}</span>
                </div>
              </div>

              {showResumeState ? (
                <div className={`check-card resume-gate ${resumableRunState?.canResume ? "resumable" : "blocked"}`}>
                  <Workflow size={20} />
                  <div>
                    <strong>{resumableRunState?.canResume ? t("resume.resumableTitle") : t("resume.blockedTitle")}</strong>
                    <span>{resumePrompt}</span>
                    {resumableRunState?.continuationId ? <small>{t("resume.continuation", { id: resumableRunState.continuationId })}</small> : null}
                  </div>
                  {resumableRunState?.canResume ? (
                    <button type="button" disabled={!canContinueBlockedRun} title={resumeActionTitle} onClick={() => void continueBlockedRun()}>
                      {isContinuingRun ? t("resume.continuingAction") : t("resume.continueAction")}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {resultApprovalError ? <div className="review-error">{resultApprovalError}</div> : null}

              <button className="approve-result-main" type="button" disabled={!canApproveResult} onClick={() => void approveResult()}>
                <CheckCircle2 size={17} />
                {isApprovingResult ? t("review.approving") : t("review.approveResult")}
              </button>
              {activeTask?.status === "review" && !canApproveResult ? <div className="review-hint">{t("review.approveBlocked")}</div> : null}

              <div className="commit-preview">
                <div className="commit-preview-header">
                  <div>
                    <strong>{t("commit.title")}</strong>
                    <span>{t("commit.subtitle")}</span>
                  </div>
                  <span className={`commit-state ${isCommitDraftSaved ? "saved" : "draft"}`}>
                    {isCommitDraftSaved ? t("commit.saved") : t("commit.draft")}
                  </span>
                </div>

                <label className="commit-field">
                  <span>{t("commit.subject")}</span>
                  <input
                    value={commitSubject}
                    maxLength={160}
                    disabled={Boolean(taskCommit)}
                    onChange={(event) => {
                      setCommitSubject(event.target.value);
                      setCommitDraftError(undefined);
                      setCommitDraftSavedAt(undefined);
                    }}
                    placeholder={t("commit.subjectPlaceholder")}
                  />
                </label>

                <label className="commit-field">
                  <span>{t("commit.body")}</span>
                  <textarea
                    value={commitBody}
                    rows={8}
                    disabled={Boolean(taskCommit)}
                    onChange={(event) => {
                      setCommitBody(event.target.value);
                      setCommitDraftError(undefined);
                      setCommitDraftSavedAt(undefined);
                    }}
                    placeholder={t("commit.bodyPlaceholder")}
                  />
                </label>

                <div className="commit-actions">
                  <button className="save-draft-button" type="button" disabled={!canSaveCommitDraft} onClick={() => void saveCommitDraft()}>
                    <Save size={15} />
                    {isCommitDraftSaving ? t("commit.saving") : t("commit.saveDraft")}
                  </button>
                  <button
                    className={`commit-locked-button ${canCommitTask ? "ready" : ""} ${taskCommit ? "committed" : ""}`}
                    type="button"
                    disabled={!canCommitTask}
                    onClick={() => setShowCommitDialog(true)}
                  >
                    {taskCommit ? <CheckCircle2 size={15} /> : canCommitTask ? <GitBranch size={15} /> : <Lock size={15} />}
                    {taskCommit ? t("commit.committed") : canCommitTask ? t("commit.commitChanges") : t("commit.commitLocked")}
                  </button>
                  <button
                    className="commit-push-button"
                    type="button"
                    disabled={!canCommitAndPush}
                    onClick={() => void commitAndPushChanges("button")}
                  >
                    <GitBranch size={15} />
                    {isCommitAndPushing ? t("automation.commitPushing") : t("automation.commitPush")}
                  </button>
                </div>

                {commitDraftError ? <div className="commit-error">{commitDraftError}</div> : null}
                {commitTaskError ? <div className="commit-error">{commitTaskError}</div> : null}
                {commitDraftSavedAt ? <div className="commit-success">{t("commit.savedAt")}</div> : null}
                {taskCommit ? <div className="commit-success">{t("commit.committedSha", { sha: taskCommit.commitSha.slice(0, 7) })}</div> : null}
                <div className="commit-hint">
                  {taskCommit ? t("commit.committedHint") : activeTask?.status === "done" ? t("commit.readyHint") : t("commit.reviewHint")}
                </div>
              </div>

              {pullRequestBlockers.length > 0 ? (
                <div className="github-blockers">
                  <strong>{t("github.blocked")}</strong>
                  {pullRequestBlockers.map((blocker) => (
                    <span key={blocker}>{t(`github.blockers.${blocker}`)}</span>
                  ))}
                </div>
              ) : null}

              {pullRequestError ? <div className="review-error">{pullRequestError}</div> : null}
              {taskBranchError ? <div className="review-error">{taskBranchError}</div> : null}

              {pullRequest ? (
                <div className="pr-created">
                  <strong>{t("github.prCreatedNumber", { number: pullRequest.number })}</strong>
                  <a href={pullRequest.url} target="_blank" rel="noreferrer">
                    {t("github.viewPr")}
                  </a>
                </div>
              ) : null}

              {pullRequest ? (
                <div className="check-card github-gate ready">
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>{checksStateLabel}</strong>
                    <span>{checksDetailLabel}</span>
                  </div>
                  <button type="button" disabled={isRefreshingPullRequestStatus} onClick={() => void refreshPullRequestStatus()}>
                    {isRefreshingPullRequestStatus ? t("github.refreshing") : t("github.refresh")}
                  </button>
                </div>
              ) : null}

              {pullRequestStatus ? (
                <div className="github-checks-panel">
                  <div className="github-checks-header">
                    <span>{t("github.mergeStatus", { state: mergeStateLabel })}</span>
                    <small>{checkedAtLabel}</small>
                  </div>
                  {pullRequestStatus.headSha ? <code>{pullRequestStatus.headSha.slice(0, 12)}</code> : null}
                  {visiblePullRequestChecks.length > 0 ? (
                    <div className="github-check-list">
                      {visiblePullRequestChecks.map((check) => (
                        <a
                          key={`${check.kind}-${check.id}`}
                          className={`github-check-row ${check.state}`}
                          href={check.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-disabled={!check.url}
                        >
                          <span className="github-check-state">{t(`github.checksState.${check.state}`)}</span>
                          <div>
                            <strong>{check.name}</strong>
                            <small>
                              {t(`github.checkKinds.${check.kind}`)}
                              {check.description ? ` - ${check.description}` : ""}
                            </small>
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <span className="github-check-empty">{t("github.noChecks")}</span>
                  )}
                </div>
              ) : null}

              <button className="create-pr-main" type="button" disabled={!canCreatePr} onClick={() => void createPullRequest()}>
                {pullRequest ? <CheckCircle2 size={17} /> : <GitPullRequest size={17} />}
                {pullRequest ? t("github.prCreated") : isCreatingPullRequest ? t("github.creatingPr") : t("actions.createPr")}
              </button>
            </section>
          </div>
        </aside>
      </section>

      <footer className="statusbar">
        <div>
          <span>
            <Play size={13} /> {runningTaskCount} {t("status.running")}
          </span>
          <span>
            <CircleDot size={13} /> {blockedTaskCount} {t("status.blocked")}
          </span>
        </div>
        <div>
          <span>UTF-8</span>
          <span>LF</span>
          <span>TypeScript</span>
          <span>
            <Check size={14} /> Prettier
          </span>
          <MoreVertical size={15} />
        </div>
      </footer>

      {showCommitDialog ? (
        <div className="modal-backdrop" role="presentation">
          <section className="commit-dialog" role="dialog" aria-modal="true" aria-labelledby="commit-dialog-title">
            <div className="commit-dialog-header">
              <div>
                <h2 id="commit-dialog-title">{t("commit.confirmTitle")}</h2>
                <p>{t("commit.confirmDescription", { count: totalChangedFiles })}</p>
              </div>
              <button className="dialog-icon-button" type="button" aria-label={t("commit.cancel")} onClick={() => setShowCommitDialog(false)}>
                <X size={17} />
              </button>
            </div>

            <div className="commit-dialog-summary">
              <span>{t("commit.subject")}</span>
              <strong>{trimmedCommitSubject}</strong>
            </div>

            {commitTaskError ? <div className="commit-error">{commitTaskError}</div> : null}

            <div className="dialog-actions">
              <button className="dialog-secondary" type="button" disabled={isCommittingTask} onClick={() => setShowCommitDialog(false)}>
                {t("commit.cancel")}
              </button>
              <button className="dialog-primary" type="button" disabled={isCommittingTask} onClick={() => void commitReviewedChanges()}>
                <GitBranch size={16} />
                {isCommittingTask ? t("commit.committing") : t("commit.confirmCommit")}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {showSettingsDialog ? (
        <div className="modal-backdrop" role="presentation">
          <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-dialog-title">
            <div className="commit-dialog-header">
              <div>
                <h2 id="settings-dialog-title">{t("settings.title")}</h2>
                <p>{t("settings.description")}</p>
              </div>
              <button className="dialog-icon-button" type="button" aria-label={t("settings.close")} onClick={() => setShowSettingsDialog(false)}>
                <X size={17} />
              </button>
            </div>

            <div className="settings-body">
              <section className="settings-section">
                <div className="settings-section-title">
                  <strong>{t("settings.modelRouting")}</strong>
                  <span>{formatModelRoute(currentModelRoute)}</span>
                </div>

                <div className="settings-grid">
                  <label className="settings-field">
                    <span>{t("settings.provider")}</span>
                    <select
                      value={settingsProvider}
                      onChange={(event) => {
                        const provider = event.target.value as ModelProviderId;
                        setSettingsProvider(provider);
                        setSettingsModel(modelOptionsByProvider[provider][0] ?? settingsModel);
                        setSettingsSaved(false);
                      }}
                    >
                      {(["openai", "anthropic", "local"] as ModelProviderId[]).map((provider) => (
                        <option key={provider} value={provider}>
                          {providerLabel(provider)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="settings-field">
                    <span>{t("settings.model")}</span>
                    <input
                      value={settingsModel}
                      list={settingsModelListId}
                      onChange={(event) => {
                        setSettingsModel(event.target.value);
                        setSettingsSaved(false);
                      }}
                      placeholder={t("settings.modelPlaceholder")}
                    />
                    <datalist id={settingsModelListId}>
                      {modelOptionsByProvider[settingsProvider].map((model) => (
                        <option key={model} value={model} />
                      ))}
                    </datalist>
                  </label>
                </div>

                <label className="settings-field">
                  <span>{t("settings.localBaseUrl")}</span>
                  <input
                    value={settingsLocalBaseUrl}
                    disabled={settingsProvider !== "local"}
                    onChange={(event) => {
                      setSettingsLocalBaseUrl(event.target.value);
                      setSettingsSaved(false);
                    }}
                    placeholder="http://localhost:11434"
                  />
                </label>

                <div className={`settings-status ${selectedProviderStatus?.configured ? "ready" : "blocked"}`}>
                  {selectedProviderStatus?.configured ? <CheckCircle2 size={16} /> : <CircleDot size={16} />}
                  <div>
                    <strong>{selectedProviderStatus?.configured ? t("settings.providerReady") : t("settings.providerMissing")}</strong>
                    <span>
                      {selectedProviderStatus
                        ? t(`settings.secretSource.${selectedProviderStatus.source}`, { envVar: selectedProviderStatus.envVar })
                        : t("settings.secretSource.missing", { envVar: "" })}
                    </span>
                  </div>
                </div>
              </section>

              <section className="settings-section">
                <div className="settings-section-title">
                  <strong>{t("settings.secrets")}</strong>
                  <span>{providerSettings?.encryptionAvailable ? t("settings.encryptionReady") : t("settings.encryptionMissing")}</span>
                </div>

                <div className="settings-grid">
                  <label className="settings-field">
                    <span>{t("settings.openaiKey")}</span>
                    <input
                      value={openaiApiKey}
                      type="password"
                      autoComplete="off"
                      disabled={!providerSettings?.encryptionAvailable}
                      onChange={(event) => {
                        setOpenaiApiKey(event.target.value);
                        setSettingsSaved(false);
                      }}
                      placeholder={openaiStatus?.configured ? t("settings.keyStored") : t("settings.keyPlaceholder")}
                    />
                  </label>

                  <label className="settings-field">
                    <span>{t("settings.anthropicKey")}</span>
                    <input
                      value={anthropicApiKey}
                      type="password"
                      autoComplete="off"
                      disabled={!providerSettings?.encryptionAvailable}
                      onChange={(event) => {
                        setAnthropicApiKey(event.target.value);
                        setSettingsSaved(false);
                      }}
                      placeholder={anthropicStatus?.configured ? t("settings.keyStored") : t("settings.keyPlaceholder")}
                    />
                  </label>
                </div>

                <div className="settings-toggles">
                  <label>
                    <input
                      type="checkbox"
                      checked={clearOpenAIKey}
                      disabled={openaiStatus?.source !== "encrypted"}
                      onChange={(event) => {
                        setClearOpenAIKey(event.target.checked);
                        setSettingsSaved(false);
                      }}
                    />
                    <span>{t("settings.clearOpenAI")}</span>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={clearAnthropicKey}
                      disabled={anthropicStatus?.source !== "encrypted"}
                      onChange={(event) => {
                        setClearAnthropicKey(event.target.checked);
                        setSettingsSaved(false);
                      }}
                    />
                    <span>{t("settings.clearAnthropic")}</span>
                  </label>
                </div>
              </section>

              <section className="settings-section compact">
                <div className={`settings-status ${providerSettings?.python.available ? "ready" : "blocked"}`}>
                  {providerSettings?.python.available ? <CheckCircle2 size={16} /> : <CircleDot size={16} />}
                  <div>
                    <strong>{providerSettings?.python.available ? t("settings.pythonReady") : t("settings.pythonMissing")}</strong>
                    <span>
                      {providerSettings?.python.version ??
                        providerSettings?.python.error ??
                        t("settings.pythonChecking")}
                    </span>
                  </div>
                </div>
              </section>

              {settingsError ? <div className="commit-error">{settingsError}</div> : null}
              {settingsSaved ? <div className="commit-success">{t("settings.saved")}</div> : null}
            </div>

            <div className="dialog-actions">
              <button className="dialog-secondary" type="button" disabled={isSavingSettings} onClick={() => setShowSettingsDialog(false)}>
                {t("settings.close")}
              </button>
              <button className="dialog-primary" type="button" disabled={isSavingSettings} onClick={() => void saveProviderSettings()}>
                <Save size={16} />
                {isSavingSettings ? t("settings.saving") : t("settings.save")}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
