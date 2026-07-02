import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, normalize, relative, resolve } from "node:path";
import type { FileEditProposal } from "@ai-dev/shared";

const MAX_REPLACEMENT_BYTES = 512 * 1024;

function sha256(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function validateRelativeFilePath(rootPath: string, filePath: string): { relativePath: string; absolutePath: string } {
  if (!filePath || filePath.includes("\0") || isAbsolute(filePath)) {
    throw new Error("Invalid edit file path.");
  }

  const relativePath = normalize(filePath).replace(/\\/g, "/");
  const absolutePath = resolve(rootPath, relativePath);
  const backToRoot = relative(rootPath, absolutePath);
  if (backToRoot.startsWith("..") || isAbsolute(backToRoot)) {
    throw new Error("Edit file path is outside the repository.");
  }

  return { relativePath, absolutePath };
}

async function readCurrentContent(absolutePath: string): Promise<Buffer> {
  try {
    return await readFile(absolutePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return Buffer.from("");
    }
    throw error;
  }
}

export async function applyFileEditProposalToDisk(
  rootPath: string,
  proposal: FileEditProposal
): Promise<{ repoPath: string; filePath: string; bytesWritten: number }> {
  const { relativePath, absolutePath } = validateRelativeFilePath(rootPath, proposal.filePath);
  const replacementBytes = Buffer.from(proposal.replacement, "utf8");
  if (replacementBytes.length > MAX_REPLACEMENT_BYTES) {
    throw new Error("Edit proposal is too large to apply safely.");
  }

  const currentContent = await readCurrentContent(absolutePath);
  const currentHash = sha256(currentContent);
  if (currentHash !== proposal.baseContentSha256) {
    throw new Error("File changed after the proposal was created. Re-run the agent before applying it.");
  }

  const replacementHash = sha256(replacementBytes);
  if (replacementHash !== proposal.replacementSha256) {
    throw new Error("Edit proposal payload failed integrity validation.");
  }

  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, replacementBytes, { encoding: "utf8" });

  return {
    repoPath: rootPath,
    filePath: relativePath,
    bytesWritten: replacementBytes.length
  };
}
