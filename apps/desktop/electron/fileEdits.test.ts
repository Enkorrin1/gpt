import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import type { FileEditProposal } from "@ai-dev/shared";
import { applyFileEditProposalToDisk } from "./fileEdits";

let tempDir = "";

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function createProposal(overrides: Partial<FileEditProposal> = {}): FileEditProposal {
  return {
    proposalId: "proposal_test",
    runId: "run_test",
    repoPath: tempDir,
    filePath: "src/example.txt",
    summary: "Update example",
    diff: "",
    replacement: "after\n",
    baseContentSha256: hash("before\n"),
    replacementSha256: hash("after\n"),
    createdAt: "2026-07-01T00:00:00.000Z",
    requiresApproval: true,
    writesFile: false,
    ...overrides
  };
}

describe("applyFileEditProposalToDisk", () => {
  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  it("applies an approved replacement inside the repository", async () => {
    tempDir = mkdtempSync(join(tmpdir(), "ai-dev-edit-"));
    const targetDir = join(tempDir, "src");
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(join(targetDir, "example.txt"), "before\n");

    const result = await applyFileEditProposalToDisk(tempDir, createProposal());

    expect(result.filePath).toBe("src/example.txt");
    expect(result.bytesWritten).toBe(Buffer.byteLength("after\n"));
    expect(readFileSync(join(targetDir, "example.txt"), "utf8")).toBe("after\n");
  });

  it("rejects stale proposals", async () => {
    tempDir = mkdtempSync(join(tmpdir(), "ai-dev-edit-"));
    mkdirSync(join(tempDir, "src"), { recursive: true });
    writeFileSync(join(tempDir, "src", "example.txt"), "changed\n");

    await expect(applyFileEditProposalToDisk(tempDir, createProposal())).rejects.toThrow(/changed after the proposal/i);
  });

  it("rejects paths outside the repository", async () => {
    tempDir = mkdtempSync(join(tmpdir(), "ai-dev-edit-"));

    await expect(
      applyFileEditProposalToDisk(tempDir, createProposal({ filePath: "../outside.txt" }))
    ).rejects.toThrow(/outside the repository/i);
  });
});
