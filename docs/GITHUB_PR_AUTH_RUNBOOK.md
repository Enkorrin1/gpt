# GitHub PR Auth Runbook

Last sync: 2026-07-11 Europe/Minsk.

This runbook unblocks pull request creation for the sequential beta-hardening
queue after collaborator-authenticated GitHub access is available.

Use it with:

- `docs/STACKED_PR_PLAN.md` for branch order and compare URLs.
- `docs/SEQUENTIAL_PR_PACKETS.md` for PR titles and bodies.
- `docs/PR_MERGE_EXECUTION_BOARD.md` for live PR status, gates, signoffs, and
  rollback tracking.
- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` for handling review comments and
  failing checks after PR opening.
- `docs/PR_OPENING_OPERATOR_QUEUE.md` for the exact first PR smoke, sequential
  opening order, stacked-review bases, and board update packet after auth.
- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for the first PR's exact launch
  scope, title/body, gates, and owner signoffs.
- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for the second PR's runtime
  redaction scope, gates, and owner signoffs.

## Current Blocker

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- The GitHub connector can read the repository but cannot create PRs because it
  is not a collaborator.

Do not mark any PR as open until a PR URL or number is visible in GitHub and
recorded in `docs/PR_MERGE_EXECUTION_BOARD.md`.

## Secret Handling Rules

- Do not paste tokens into source files, docs, PR bodies, issue comments, chat,
  shell history, logs, terminal transcripts, or screenshots.
- Do not commit `.env`, credential files, caches, generated auth files, or
  command output that contains account identifiers beyond normal GitHub user
  names.
- Do not store PATs, OAuth codes, credential screenshots, or connector secrets
  in this repository.
- Prefer browser-based `gh auth login` or GitHub web UI sign-in.
- If a token must be used, provide it only to the interactive `gh auth login`
  prompt or a process environment variable outside the repository. Do not write
  it into this repo.
- After auth, verify capability with metadata commands; do not print secrets.

## Auth Unblock Paths

Choose exactly one:

1. Signed-in GitHub web UI with a collaborator account.
2. Local `gh auth login` using a collaborator account.
3. GitHub connector identity granted collaborator permissions.

The web UI path is enough for manual PR opening. The `gh` path is useful for
repeatable local PR creation and PR listing.

## Local `gh` Auth Flow

Run from `D:\Project\GPT`:

```powershell
gh auth login
gh auth status
gh repo view Enkorrin1/gpt --json nameWithOwner,viewerPermission,defaultBranchRef
gh pr list --repo Enkorrin1/gpt --limit 20
```

Expected result:

- `gh auth status` reports a logged-in GitHub account.
- `viewerPermission` is a collaborator-capable role such as `WRITE`, `MAINTAIN`,
  or `ADMIN`.
- `defaultBranchRef.name` is `main`.
- `gh pr list` succeeds. It may return an empty list; failure means PR opening is
  still blocked.

Stop if the authenticated account only has read permission.

## Pre-Open Scope Check

Before opening any PR:

```powershell
git status --short --branch
git fetch origin --prune
git branch -r --list "origin/codex/*"
```

Required:

- Worktree is clean except intentional docs updates for the current tail branch.
- The target head branch exists under `origin/codex/*`.
- The public or authenticated GitHub PR list does not already contain a PR for
  the same head branch.
- No unrelated artifacts, env files, caches, generated folders, tokens, or
  installer outputs are included.

## Opening Strategy

Preferred one-at-a-time merge:

1. Open PR 1 into `main`.
2. Wait for gates and owner signoffs.
3. Merge PR 1.
4. Open PR 2 into the updated `main`.
5. Continue until the docs tail is merged.

Stacked-review strategy:

1. Open PR 1 into `main`.
2. Open each later PR against the previous numbered branch.
3. Review the whole stack.
4. Merge from the bottom and retarget or reopen later PRs against updated
   `main` as needed.

Do not open every branch against `main` at once unless reviewers accept noisy
diffs from stacked ancestry.

## First PR Commands

Use the first PR as the auth smoke test:

```powershell
gh pr create `
  --repo Enkorrin1/gpt `
  --draft `
  --base main `
  --head codex/beta-safety-release `
  --title "Prepare beta safety gates and release handoff" `
  --body "Temporary draft body. Replace with the PR 1 body from docs/SEQUENTIAL_PR_PACKETS.md before requesting review."
```

After creation:

```powershell
gh pr list --repo Enkorrin1/gpt --head codex/beta-safety-release --limit 1
gh pr view --repo Enkorrin1/gpt --web
```

Important: `docs/SEQUENTIAL_PR_PACKETS.md` contains all packet bodies. Replace
the temporary body in GitHub with only the PR 1 body from that file before
requesting review. Do not paste all packet bodies into a single sequential PR.

## Manual Web UI Flow

For PR 1:

```text
https://github.com/Enkorrin1/gpt/compare/main...codex/beta-safety-release?quick_pull=1
```

Then:

1. Set the PR as draft.
2. Use title `Prepare beta safety gates and release handoff`.
3. Copy only PR 1 body from `docs/SEQUENTIAL_PR_PACKETS.md`.
4. Create the PR.
5. Copy the PR URL into `docs/PR_MERGE_EXECUTION_BOARD.md`.

For later PRs, use the compare URLs in `docs/STACKED_PR_PLAN.md` and the
matching body packet in `docs/SEQUENTIAL_PR_PACKETS.md`.

## Board Update After PR Opening

Immediately update `docs/PR_MERGE_EXECUTION_BOARD.md`:

- Change the row status from `Blocked: auth` to `Open`.
- Add the PR URL.
- Add base, head, and compare URL used if it differs from the row.
- Set gate record to `Pending`.
- Add owner signoff placeholders.
- Keep later rows blocked until their dependency is satisfied or until stacked
  review is intentionally chosen.

Commit this board update in a docs-only branch after PR opening if the team
wants the local board to mirror GitHub state.

## Gate Rules Before Merge

Code-bearing PRs:

```bash
git status --short --branch
git diff --check
npm run i18n:check
npm run typecheck
npm run test
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
npm run agent:evals
npm audit --audit-level=moderate
npm --workspace apps/desktop run build
rg -n "child_process|ipcRenderer|process\.|require\(" apps/desktop/src
```

Runtime PRs also require:

```bash
python -m ruff check agent scripts/run_agent_evals.py
```

Renderer PRs also require QA strict grep:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Docs-only PRs:

```bash
git status --short --branch
git diff --check
npm run i18n:check
```

Expected i18n result: 261 keys across `ru`, `en`, `es`, and `pt-BR`.

## Package Rule

Do not run package or refresh checksums unless the PR changes package config,
lockfile, icon assets, packaging workflow, release docs artifact wording,
installer payload expectations, or dist installer artifacts.

Public beta remains blocked by Windows signing, macOS signing/notarization,
final icon quality, and final public release/update path.

## Stop Rules

Stop PR opening or merging when:

- `gh auth status`, `gh repo view`, or `gh pr list` fails.
- Authenticated permission is read-only.
- Auth scopes or permissions do not allow PR creation.
- A PR URL/number cannot be verified.
- The branch is compared against the wrong base.
- Required gates fail.
- Runtime PRs violate dependency order or flat continuation metadata.
- Renderer PRs introduce direct Node/Electron/shell/git access.
- UI copy changes without `ru/en/es/pt-BR` coverage.
- Browser-fallback smoke is treated as packaged Electron shell coverage.
- Any secret, token, env file, cache, temp folder, generated build output, or
  unrelated artifact appears in the diff.

## Wave 27 Assignments

- Runtime A27: validate runtime PR order and gates remain intact in this runbook.
- Desktop UX U27: validate UI PR evidence and renderer isolation caveats remain
  intact in this runbook.
- Release R27: validate auth paths, PR opening commands, board update workflow,
  package criteria, and public beta blockers.
- QA Q27: validate no-secret handling, artifact hygiene, gate requirements,
  i18n 261/4, renderer greps, docs-only gates, and stop rules.
