import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GitStatusSummary, TaskRecord } from "@ai-dev/shared";
import { buildPullRequestReadiness, buildTaskBranchName, getGitHubPullRequestStatus, parseGitHubRepository } from "./github";

const originalGitHubToken = process.env.GITHUB_TOKEN;

function jsonResponse(payload: unknown, ok = true): Response {
  return {
    ok,
    json: async () => payload
  } as Response;
}

function gitStatusWithRemote(url: string): GitStatusSummary {
  return {
    repoPath: "D:/work/example",
    rootPath: "D:/work/example",
    repoName: "example",
    isGitRepo: true,
    branch: "feature/test",
    isDirty: false,
    changedFiles: [],
    remote: {
      name: "origin",
      url
    },
    ahead: 0,
    behind: 0
  };
}

beforeEach(() => {
  process.env.GITHUB_TOKEN = "test-token";
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  if (typeof originalGitHubToken === "string") {
    process.env.GITHUB_TOKEN = originalGitHubToken;
  } else {
    delete process.env.GITHUB_TOKEN;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("parseGitHubRepository", () => {
  it("parses HTTPS GitHub remotes", () => {
    expect(parseGitHubRepository(gitStatusWithRemote("https://github.com/acme/webapp.git"))).toEqual({
      host: "github.com",
      owner: "acme",
      repo: "webapp",
      remoteName: "origin",
      htmlUrl: "https://github.com/acme/webapp"
    });
  });

  it("parses SSH GitHub remotes", () => {
    expect(parseGitHubRepository(gitStatusWithRemote("git@github.com:acme/webapp.git"))).toEqual({
      host: "github.com",
      owner: "acme",
      repo: "webapp",
      remoteName: "origin",
      htmlUrl: "https://github.com/acme/webapp"
    });
  });
});

describe("buildTaskBranchName", () => {
  it("creates stable safe task branches", () => {
    const task: TaskRecord = {
      id: "task_01234567-89ab-cdef",
      title: "Add GitHub OAuth / PR flow!",
      repoPath: "D:/work/example",
      repoName: "example",
      model: "gpt-4.1",
      status: "done",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z"
    };

    expect(buildTaskBranchName(task)).toBe("ai-dev/add-github-oauth-pr-flow-89abcdef");
  });
});

describe("buildPullRequestReadiness", () => {
  it("requires a task branch when the current branch is the base branch", () => {
    const task: TaskRecord = {
      id: "task_01234567-89ab-cdef",
      title: "Add GitHub OAuth",
      repoPath: "D:/work/example",
      repoName: "example",
      model: "gpt-4.1",
      status: "done",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z"
    };

    const readiness = buildPullRequestReadiness({
      task,
      gitStatus: {
        ...gitStatusWithRemote("https://github.com/acme/webapp.git"),
        branch: "main"
      },
      taskCommit: {
        taskId: task.id,
        repoPath: task.repoPath,
        commitSha: "abc123",
        subject: "Add GitHub OAuth",
        body: "",
        committedFiles: ["apps/desktop/src/App.tsx"],
        committedAt: "2026-07-01T00:00:00.000Z"
      },
      draft: null,
      baseBranch: "main",
      headSha: "abc123"
    });

    expect(readiness.isReady).toBe(false);
    expect(readiness.blockers).toContain("defaultBranch");
    expect(readiness.suggestedBranch).toBe("ai-dev/add-github-oauth-89abcdef");
  });
});

describe("getGitHubPullRequestStatus", () => {
  it("aggregates commit statuses and check runs from the PR head SHA", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        html_url: "https://github.com/acme/webapp/pull/7",
        state: "open",
        draft: true,
        mergeable: true,
        mergeable_state: "clean",
        head: { sha: "abc123def456" }
      }))
      .mockResolvedValueOnce(jsonResponse({
        state: "success",
        total_count: 1,
        statuses: [
          {
            id: 101,
            context: "ci/legacy",
            state: "success",
            description: "Legacy CI passed",
            target_url: "https://ci.example/status/101",
            updated_at: "2026-07-01T10:00:00.000Z"
          }
        ]
      }))
      .mockResolvedValueOnce(jsonResponse({
        total_count: 2,
        check_runs: [
          {
            id: 201,
            name: "build",
            status: "completed",
            conclusion: "success",
            html_url: "https://github.com/acme/webapp/runs/201",
            output: { title: "Build passed" }
          },
          {
            id: 202,
            name: "lint",
            status: "in_progress",
            conclusion: null,
            html_url: "https://github.com/acme/webapp/runs/202"
          }
        ]
      }));

    const status = await getGitHubPullRequestStatus({
      taskId: "task_1",
      repoPath: "D:/work/example",
      owner: "acme",
      repo: "webapp",
      number: 7,
      title: "Draft PR",
      url: "https://github.com/acme/webapp/pull/7",
      state: "open",
      draft: true,
      headBranch: "ai-dev/task",
      baseBranch: "main",
      createdAt: "2026-07-01T09:00:00.000Z"
    });

    expect(status.checksState).toBe("pending");
    expect(status.headSha).toBe("abc123def456");
    expect(status.statusesCount).toBe(1);
    expect(status.checkRunsCount).toBe(2);
    expect(status.pendingChecksCount).toBe(1);
    expect(status.failingChecksCount).toBe(0);
    expect(status.checks).toEqual([
      expect.objectContaining({ kind: "status", name: "ci/legacy", state: "success" }),
      expect.objectContaining({ kind: "checkRun", name: "build", state: "success" }),
      expect.objectContaining({ kind: "checkRun", name: "lint", state: "pending" })
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.github.com/repos/acme/webapp/commits/abc123def456/status",
      expect.any(Object)
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "https://api.github.com/repos/acme/webapp/commits/abc123def456/check-runs?per_page=20",
      expect.any(Object)
    );
  });

  it("marks failing check runs as PR check failures", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        html_url: "https://github.com/acme/webapp/pull/8",
        state: "open",
        draft: false,
        mergeable: false,
        mergeable_state: "dirty",
        head: { sha: "failing123" }
      }))
      .mockResolvedValueOnce(jsonResponse({ state: "success", total_count: 0, statuses: [] }))
      .mockResolvedValueOnce(jsonResponse({
        total_count: 1,
        check_runs: [
          {
            id: 301,
            name: "test",
            status: "completed",
            conclusion: "failure",
            html_url: "https://github.com/acme/webapp/runs/301",
            output: { title: "Tests failed" }
          }
        ]
      }));

    const status = await getGitHubPullRequestStatus({
      taskId: "task_2",
      repoPath: "D:/work/example",
      owner: "acme",
      repo: "webapp",
      number: 8,
      title: "Draft PR",
      url: "https://github.com/acme/webapp/pull/8",
      state: "open",
      draft: false,
      headBranch: "ai-dev/failing-task",
      baseBranch: "main",
      createdAt: "2026-07-01T09:00:00.000Z"
    });

    expect(status.checksState).toBe("failure");
    expect(status.failingChecksCount).toBe(1);
    expect(status.pendingChecksCount).toBe(0);
    expect(status.checks[0]).toMatchObject({
      kind: "checkRun",
      name: "test",
      state: "failure",
      description: "Tests failed"
    });
  });
});
