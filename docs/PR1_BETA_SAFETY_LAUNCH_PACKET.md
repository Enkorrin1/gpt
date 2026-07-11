# PR 1 Beta Safety Launch Packet

Last sync: 2026-07-12 Europe/Minsk.

This packet is the launch checklist for the first sequential PR:
`codex/beta-safety-release` into `main`.

Use it with:

- `docs/PR_OPENING_OPERATOR_QUEUE.md` for the queue and first PR smoke.
- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for the next runtime PR once
  PR 1 is merged or stacked review is selected.
- `docs/SEQUENTIAL_PR_PACKETS.md` for the canonical PR 1 title and body.
- `docs/PR_MERGE_EXECUTION_BOARD.md` for the row update after the PR URL exists.
- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` for failed checks or review comments.

## Current External State

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- `origin/codex/beta-safety-release` exists and points to
  `584ee9b Prepare beta safety gates and release handoff`.
- The queue remains `Blocked: auth` until collaborator-authenticated PR creation
  is available.

## PR Target

- Base: `main`
- Head: `codex/beta-safety-release`
- Initial state: draft
- Compare URL:

```text
https://github.com/Enkorrin1/gpt/compare/main...codex/beta-safety-release?quick_pull=1
```

Do not open PR 2 until PR 1 has a verified URL, the board row is updated, and
the owning lanes agree that the next PR can start.

## Scope Snapshot

Local comparison used for this packet:

```powershell
git diff --stat origin/main...origin/codex/beta-safety-release
git diff --name-only origin/main...origin/codex/beta-safety-release
git log --oneline origin/main..origin/codex/beta-safety-release
```

Observed PR 1 scope:

- CI expansion in `.github/workflows/ci.yml`.
- Local artifact hygiene in `.gitignore`.
- Desktop package metadata and icon assets under `apps/desktop/build/`,
  `apps/desktop/package.json`, and `package-lock.json`.
- Electron task store blocked-status persistence and tests.
- GitHub/default-branch guard coverage in Electron tests.
- Renderer command parser, mock/demo isolation, localized strings, and small
  layout polish.
- Shared event status support in `packages/shared/src/events.ts`.
- Release, task, and beta plan docs.

This PR is intentionally broad as the beta baseline. Later PRs must stay narrow
and should not move their changes backward into PR 1.

## PR Title

```text
Prepare beta safety gates and release handoff
```

## PR Body

```markdown
## Summary

- hardens beta safety behavior for branch-sensitive Git actions and command handling
- isolates demo/mock fallback behavior so real repository/task/diff data is not replaced
- adds the initial blocked task/status foundation used by later resumable runtime work
- updates release handoff materials, metadata, icon assets, and CI/release gate expectations

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm run package, only if the release owner requests a refreshed installer handoff

## Review Focus

- default branch Commit & Push protection remains enforced
- Russian commit/push commands use real UTF-8 Cyrillic, not mojibake
- demo data cannot mask real repository, task, or diff state
- release artifacts and generated output are not included unless intentionally release-owned

## Rollback

Revert this PR before any dependent runtime/UI PRs if the beta safety baseline
or release handoff changes are not accepted.
```

## Pre-Open Checklist

Run from `D:\Project\GPT` after collaborator auth is available:

```powershell
git status --short --branch
git fetch origin --prune
git branch -r --list origin/codex/beta-safety-release
gh auth status
gh pr list --repo Enkorrin1/gpt --limit 20
```

Stop if a PR for `codex/beta-safety-release` already exists. Update the board
with the existing PR URL instead of opening a duplicate.

## Required Gates Before Merge

Code and release baseline gates:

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
```

Renderer isolation check:

```bash
rg -n "child_process|ipcRenderer|process\.|require\(" apps/desktop/src
```

Expected renderer isolation result: no direct renderer Node/Electron API
matches.

QA strict renderer check:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Expected strict grep result: no matches in renderer source.

Package only when Release explicitly requests a refreshed artifact:

```bash
npm run package
```

If packaging is rerun, Release must record the new installer path and checksum
and mark older checksum evidence stale.

## Owner Assignments

Runtime A30:

- Confirm PR 1 does not smuggle later runtime loop work into the baseline.
- Review `packages/shared/src/events.ts` only for compatibility with later
  blocked/resumable work.
- Stop if PR 1 changes provider adapters, Python runtime policy, or continuation
  metadata that belongs to PRs 2-5.

Desktop UX U30:

- Validate default-branch Commit & Push blocking, localized command parsing,
  mock/demo isolation, empty/blocked states, and renderer layout polish.
- Confirm all UI copy remains localized in `ru`, `en`, `es`, and `pt-BR`.
- Require renderer isolation and strict grep evidence before signoff.

Release R30:

- Own PR creation, package metadata, icon assets, CI gate wording, release docs,
  package/checksum decision, and public beta blocker wording.
- Open only PR 1 first and keep it draft until gate evidence is attached.
- Do not include generated installer output unless Release explicitly refreshes
  the package handoff.

QA Q30:

- Own full gate evidence, i18n 261/4, no-secret/no-artifact policy, default
  branch guard tests, Russian command tests, task-store blocked tests, and board
  row completeness.
- Block PR 2 until PR 1 has URL, gates, owner signoffs, and merge/retarget
  decision recorded.

## Board Update Packet

After PR 1 opens, update `docs/PR_MERGE_EXECUTION_BOARD.md` row 1 or add this
note:

```text
PR 1:
- URL:
- Base/head: main <- codex/beta-safety-release
- Draft or ready:
- Checks visible:
- Gate state:
- Release signoff:
- QA signoff:
- UX signoff:
- Runtime compatibility note:
- Package/checksum decision:
- Reviewer state:
- Merge readiness:
- Next action:
```

## Stop Rules

Stop PR 1 opening or merge when:

- GitHub auth or collaborator permission is missing.
- A duplicate PR already exists for `codex/beta-safety-release`.
- The PR base is not `main`.
- Required gates fail or are missing.
- UI strings lose `ru`, `en`, `es`, or `pt-BR` coverage.
- Renderer code introduces direct Node/Electron/shell/git access.
- Generated installer artifacts appear without Release ownership.
- Secrets, tokens, `.env` files, caches, logs, or unrelated local artifacts
  enter the diff.
- Reviewer requested changes are unresolved.
