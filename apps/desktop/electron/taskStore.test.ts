import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { TaskStore } from "./taskStore";

let tempDir = "";
let store: TaskStore | null = null;

function createStore(): TaskStore {
  tempDir = mkdtempSync(join(tmpdir(), "ai-dev-task-store-"));
  store = new TaskStore(join(tempDir, "state.sqlite"));
  return store;
}

function createLegacyDatabase(): string {
  tempDir = mkdtempSync(join(tmpdir(), "ai-dev-task-store-"));
  const databasePath = join(tempDir, "state.sqlite");
  const database = new DatabaseSync(databasePath);
  database.exec(`
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      repo_path TEXT NOT NULL,
      repo_name TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'review', 'done', 'failed')),
      active_run_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    INSERT INTO tasks
      (id, title, description, repo_path, repo_name, model, status, active_run_id, created_at, updated_at)
    VALUES
      ('task_legacy', 'Legacy task', NULL, 'D:/work/example', 'example', 'gpt-5-codex', 'failed', NULL, '2026-07-01T00:00:00.000Z', '2026-07-01T00:00:00.000Z');
  `);
  database.close();
  return databasePath;
}

describe("TaskStore", () => {
  afterEach(() => {
    store?.close();
    store = null;

    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  it("stores blocked task status", () => {
    const taskStore = createStore();
    const task = taskStore.createTask({
      title: "Wait for approval",
      repoPath: "D:/work/example",
      repoName: "example",
      model: "gpt-5-codex"
    });

    const blocked = taskStore.markTaskBlocked(task.id);

    expect(blocked.status).toBe("blocked");
    expect(blocked.activeRunId).toBeUndefined();
    expect(taskStore.listTasks()[0]?.status).toBe("blocked");
  });

  it("migrates legacy task status constraints before storing blocked status", () => {
    store = new TaskStore(createLegacyDatabase());

    const blocked = store.markTaskBlocked("task_legacy");

    expect(blocked.status).toBe("blocked");
    expect(store.listTasks()[0]?.status).toBe("blocked");
  });
});
