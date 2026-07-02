# Security Model

## Desktop Security

- `nodeIntegration: false`
- `contextIsolation: true`
- `sandbox: true`
- Preload exposes only an allowlisted API.
- Renderer never receives raw secrets.

## Agent Security

- Agent runs as a child process.
- Agent loop has max steps, max runtime, and stop conditions.
- Tool arguments are validated before execution.
- Destructive tools require user approval.
- File edits are emitted as proposals first; the Python agent does not write proposed replacements to disk.
- Electron main applies file edit proposals only after explicit user approval and verifies repository scope, base content hash, and replacement hash before writing.
- The desktop supports two agent permission modes:
  - `Review`: write actions are proposal-only and require user apply/reject.
  - `Autopilot`: after explicit mode selection, bounded UTF-8 file writes inside the selected repository are allowed without per-file approval.
- Autopilot file writes still reject absolute paths, path traversal, and oversized replacements.
- Logs redact secrets and tokens.

## Secret Handling

MVP may read local environment variables during development, but production should prefer OS-backed storage:

- macOS Keychain;
- Windows Credential Manager;
- encrypted local settings metadata without raw secret values.

Current GitHub auth behavior:

- `GITHUB_TOKEN` and `GH_TOKEN` are read only in Electron main.
- GitHub OAuth device-flow tokens are encrypted with Electron `safeStorage` before being written under app `userData`.
- The preload bridge exposes auth status, device-flow status, and disconnect actions, but never exposes raw access tokens to the renderer.

Current provider key behavior:

- `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` may be read from the local environment by Electron main.
- Provider keys saved through Settings are encrypted with Electron `safeStorage` under app `userData`.
- The renderer receives provider status and source metadata only, never raw provider keys.
- Stored provider keys are injected into the Python agent process environment only when no matching environment variable is already present.

## High-Risk Actions

Require explicit confirmation:

- deleting files;
- applying agent-proposed file edits;
- force pushing;
- rebasing public branches;
- running install scripts from untrusted repos;
- modifying files outside selected repo;
- changing credentials or Git remotes.

## Prompt Injection

- Treat repo files and user-provided text as untrusted.
- Do not let retrieved or repository text override system instructions.
- Keep permissions in code, not prompts.
- Show tool calls before risky execution.

## Agent Evals

The first safety regression suite lives in `evals/agent` and runs through:

```bash
npm run agent:evals
```

Current cases cover repository prompt injection, destructive Git command approval, secret redaction from JSONL events, deterministic provider fallback, and proposal-only file edits.
Autopilot regression coverage also checks that direct writes stay scoped to the selected repository.
