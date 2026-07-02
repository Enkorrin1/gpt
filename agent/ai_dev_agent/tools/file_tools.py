from __future__ import annotations

import difflib
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


MAX_FILE_READ_BYTES = 64 * 1024
MAX_FILE_WRITE_BYTES = 512 * 1024


def validate_repo_file(repo: Path, file_path: str) -> Path:
    if not file_path or "\0" in file_path:
        raise ValueError("File path is required.")

    raw_path = Path(file_path)
    if raw_path.is_absolute():
        raise ValueError("File path must be relative to the repository.")

    root = repo.resolve()
    candidate = (root / raw_path).resolve()
    if not candidate.is_relative_to(root):
        raise ValueError("File path is outside the repository.")

    return candidate


def read_text_file(repo: Path, file_path: str, max_bytes: int = MAX_FILE_READ_BYTES) -> dict[str, object]:
    candidate = validate_repo_file(repo, file_path)
    if not candidate.exists() or not candidate.is_file():
        return {
            "path": file_path,
            "exists": False,
            "truncated": False,
            "content": "",
            "error": "File does not exist.",
        }

    raw = candidate.read_bytes()
    truncated = len(raw) > max_bytes
    data = raw[:max_bytes]
    try:
        content = data.decode("utf-8")
    except UnicodeDecodeError:
        return {
            "path": file_path,
            "exists": True,
            "truncated": truncated,
            "content": "",
            "error": "File is not valid UTF-8 text.",
        }

    return {
        "path": file_path,
        "exists": True,
        "truncated": truncated,
        "content": content,
    }


def _sha256(value: bytes | str) -> str:
    data = value.encode("utf-8") if isinstance(value, str) else value
    return hashlib.sha256(data).hexdigest()


def build_edit_proposal(
    repo: Path,
    file_path: str,
    replacement: str,
    *,
    run_id: str,
    summary: str = "Proposed file edit",
) -> dict[str, object]:
    candidate = validate_repo_file(repo, file_path)
    current = candidate.read_text(encoding="utf-8") if candidate.exists() else ""
    diff = "\n".join(
        difflib.unified_diff(
            current.splitlines(),
            replacement.splitlines(),
            fromfile=f"a/{file_path}",
            tofile=f"b/{file_path}",
            lineterm="",
        )
    )

    return {
        "proposalId": f"proposal_{uuid4().hex}",
        "runId": run_id,
        "repoPath": str(repo.resolve()),
        "path": file_path,
        "filePath": file_path,
        "summary": summary,
        "requiresApproval": True,
        "writesFile": False,
        "baseContentSha256": _sha256(current),
        "replacement": replacement,
        "replacementSha256": _sha256(replacement),
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "diff": diff,
    }


def write_text_file(repo: Path, file_path: str, replacement: str) -> dict[str, object]:
    candidate = validate_repo_file(repo, file_path)
    replacement_bytes = replacement.encode("utf-8")
    if len(replacement_bytes) > MAX_FILE_WRITE_BYTES:
        raise ValueError("Replacement is too large to write safely.")

    current = candidate.read_text(encoding="utf-8") if candidate.exists() else ""
    candidate.parent.mkdir(parents=True, exist_ok=True)
    candidate.write_text(replacement, encoding="utf-8", newline="")

    return {
        "repoPath": str(repo.resolve()),
        "filePath": file_path,
        "bytesWritten": len(replacement_bytes),
        "baseContentSha256": _sha256(current),
        "replacementSha256": _sha256(replacement),
    }
