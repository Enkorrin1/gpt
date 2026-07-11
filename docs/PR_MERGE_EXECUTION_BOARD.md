# PR Merge Execution Board

Last sync: 2026-07-11 Europe/Minsk.

This is the live control board for opening, reviewing, gating, approving,
merging, and rolling back the sequential PR queue.

Use this file together with:

- `docs/STACKED_PR_PLAN.md` for branch order and compare URLs.
- `docs/SEQUENTIAL_PR_PACKETS.md` for ready-to-copy PR titles and bodies.
- `docs/GITHUB_PR_AUTH_RUNBOOK.md` for collaborator auth and safe PR opening.
- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` for review comments, failing checks,
  retargeting, and merge blockers after PR opening.
- `docs/PR_OPENING_OPERATOR_QUEUE.md` for the exact first PR smoke,
  sequential order, stacked-review bases, and row update packet.
- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for PR 1 launch scope, gates,
  owner assignments, and board note.
- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for PR 2 runtime redaction
  launch scope, gates, owner assignments, and board note.
- `docs/STACK_MERGE_READINESS.md` for final gate and rollback context.

## Current State

- Original board branch: `codex/pr-merge-execution-board`.
- Latest docs-tail branch: `codex/pr2-runtime-redaction-launch-packet`.
- Previous docs-tail branch: `codex/sequential-pr-packets` at `c463d00`.
- Verify listed `origin/codex/*` branches with `git branch -r --list
  "origin/codex/*"` before opening PRs.
- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- GitHub connector was previously able to read the repository but could not
  create PRs because it was not a collaborator.

Current operating mode: branches are pushed, PR opening is blocked by GitHub
auth/collaborator access. Use `docs/GITHUB_PR_AUTH_RUNBOOK.md` when auth becomes
available.

## Status Legend

Use one of these exact status values when updating the board:

- `Blocked: auth` - branch is ready, but PR cannot be opened without
  collaborator-authenticated GitHub access.
- `Ready to open` - collaborator auth is available and the PR has not been
  opened yet.
- `Open` - PR exists and its PR number/link is recorded.
- `Gates running` - required checks are in progress.
- `Changes requested` - review or gates found work required before merge.
- `Approved` - owning track plus QA have signed off and gates are green.
- `Merged` - PR is merged into its base.
- `Skipped` - intentionally folded into another PR, with reason recorded.

Never mark a PR as `Open`, `Approved`, or `Merged` without the PR URL, gate
evidence, and owner signoffs recorded.

## Execution Board

| Order | Head branch | Preferred base | Stacked-review base | Owners | Status | PR URL | Gate record | Next action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `codex/beta-safety-release` | `main` | `main` | Release + QA | `Blocked: auth` | TBD | TBD | Open first after collaborator auth |
| 2 | `codex/runtime-redaction-harness` | `main` after 1 | `codex/beta-safety-release` | Runtime + QA | `Blocked: auth` | TBD | TBD | Open after PR 1 merges or as stacked review |
| 3 | `codex/runtime-status-events` | `main` after 2 | `codex/runtime-redaction-harness` | Runtime + QA | `Blocked: auth` | TBD | TBD | Open after PR 2 gates/signoff |
| 4 | `codex/runtime-path-policy` | `main` after 3 | `codex/runtime-status-events` | Runtime + QA | `Blocked: auth` | TBD | TBD | Open after PR 3 gates/signoff |
| 5 | `codex/runtime-resume-contract` | `main` after 4 | `codex/runtime-path-policy` | Runtime + QA | `Blocked: auth` | TBD | TBD | Open after PR 4 gates/signoff |
| 6 | `codex/desktop-blocked-mapping` | `main` after 5 | `codex/runtime-resume-contract` | Runtime + Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after flat runtime continuation contract |
| 7 | `codex/renderer-blocked-resume` | `main` after 6 | `codex/desktop-blocked-mapping` | Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after blocked task persistence lands |
| 8 | `codex/blocked-run-continue` | `main` after 7 | `codex/renderer-blocked-resume` | Desktop UX + Runtime + QA | `Blocked: auth` | TBD | TBD | Open after blocked/resume UI lands |
| 9 | `codex/structured-chat-commands` | `main` after 8 | `codex/blocked-run-continue` | Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after Continue routing lands |
| 10 | `codex/command-affordance-chips` | `main` after 9 | `codex/structured-chat-commands` | Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after structured commands land |
| 11 | `codex/command-chip-state-model` | `main` after 10 | `codex/command-affordance-chips` | Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after chip affordances land |
| 12 | `codex/stack-merge-readiness` | `main` after 11 | `codex/command-chip-state-model` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open after code/UI stack gates are green |
| 13 | `codex/native-chip-keyboard-smoke` | `main` after 12 | `codex/stack-merge-readiness` | Desktop UX + QA | `Blocked: auth` | TBD | TBD | Open after readiness packet lands |
| 14 | `codex/sequential-pr-plan` | `main` after 13 | `codex/native-chip-keyboard-smoke` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open after localized keyboard smoke lands |
| 15 | `codex/sequential-pr-packets` | `main` after 14 | `codex/sequential-pr-plan` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into PR 14 |
| 16 | `codex/pr-merge-execution-board` | `main` after 15 | `codex/sequential-pr-packets` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |
| 17 | `codex/github-auth-pr-runbook` | `main` after 16 | `codex/pr-merge-execution-board` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |
| 18 | `codex/pr-review-ci-triage` | `main` after 17 | `codex/github-auth-pr-runbook` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |
| 19 | `codex/pr-opening-operator-queue` | `main` after 18 | `codex/pr-review-ci-triage` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |
| 20 | `codex/pr1-beta-safety-launch-packet` | `main` after 19 | `codex/pr-opening-operator-queue` | HQ + Release + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |
| 21 | `codex/pr2-runtime-redaction-launch-packet` | `main` after 20 | `codex/pr1-beta-safety-launch-packet` | HQ + Runtime + QA | `Blocked: auth` | TBD | TBD | Open last or fold into final docs tail |

## Opening Checklist

Before opening each PR:

1. Confirm collaborator-authenticated access exists.
   Accepted unblock paths are signed-in GitHub web UI, local `gh auth login`,
   or granting the GitHub connector identity collaborator permissions.
2. Run `git status --short --branch` locally and confirm no unintended changes.
3. Run `git fetch origin --prune`.
4. Confirm the head branch exists with `git branch -r --list origin/<head>`.
5. Confirm no PR is already open for the same head branch.
6. Choose the base:
   - one-at-a-time merge: `main` after prior PR merge;
   - stacked review: previous numbered branch.
7. Copy the title/body from `docs/SEQUENTIAL_PR_PACKETS.md`.
8. Paste the PR URL or number back into this board.

Do not create all stacked branches against `main` at once unless reviewers accept
noisy diffs from branch ancestry.

## Row Update Fields

When a PR opens, update the row or add a short note with:

- PR URL and number.
- Base, head, and compare URL actually used.
- Draft or ready-for-review state.
- Review state: waiting, changes requested, approved, or merged.
- Gate state: not started, running, failed, or passed.
- Owner signoffs: Runtime, Desktop UX, Release, QA/i18n/Security, as applicable.
- Dependency on previous PR: satisfied, blocked, or folded.
- Rollback note if it differs from the shared rollback control below.

## Gate Recording

For code-bearing PRs, record the exact gate result in the `Gate record` column
or in a short note under this section:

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

Expected renderer grep result: no matches.

Runtime PRs also record:

```bash
python -m ruff check agent scripts/run_agent_evals.py
```

If `packages/shared/src/events.ts` changes, explicitly record `npm run
typecheck` and `npm run test` results even if the PR otherwise looks runtime
only.

Run `npm run package` only for release-owned package, installer, icon,
electron-builder, or beta handoff artifact changes.

QA strict renderer grep for renderer PRs:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Docs-only PRs record:

```bash
git status --short --branch
git diff --check
npm run i18n:check
```

Localization gate expectation: 261 keys across `ru`, `en`, `es`, and `pt-BR`
with no missing keys or placeholder mismatch.

## Signoff Lanes

Runtime signoff:

- Required for PRs 2-6 and PR 8.
- PRs 2-5 must keep the runtime order: redaction harness, status events, path
  policy, then flat resumable continuation contract.
- PR 5 must keep continuation metadata flat: `canResume`, `resumeStrategy`,
  `resumeReason`, `resumePrompt`, and `continuationId`.
- PR 6 must consume the flat runtime contract without changing Python runtime
  schema.
- Later desktop PRs must not merge before PR 5 and PR 6 are accepted.

Desktop UX signoff:

- Required for PRs 6-11 and PR 13.
- Evidence must cover blocked/resumable display, guarded Continue, structured
  commands, command chips, clickable blocked chip semantics, keyboard focus, and
  localized chip labels/titles/aria labels.
- Renderer code must remain isolated from Node/Electron APIs and use preload IPC
  only.
- Browser-fallback smoke must not be recorded as packaged Electron shell
  coverage.

Release signoff:

- Required for PRs 1, 12, 14, 15, and 16, and for any package/release wording
  change.
- Package rebuild/checksum refresh is required only if package config, lockfile,
  icon assets, packaging workflow, release docs artifact wording, installer
  payload expectations, or dist installer artifacts change.
- Public beta blockers remain Windows signing, macOS signing/notarization, final
  icon quality, and the final public release/update path.

QA/i18n/Security signoff:

- Required for every PR.
- Must verify no unrelated artifacts, caches, generated folders, env files,
  tokens, secrets, or installer artifacts are included unless Release owns that
  PR.
- Must verify i18n, renderer isolation, strict grep where relevant, and rollback
  notes.
- Must ensure destructive Git/file behavior remains behind explicit approval.

## Stop Rules

Stop the queue and do not open or merge later PRs when any of these happens:

- GitHub auth/collaborator access is missing.
- A PR compares against the wrong base and would produce noisy or misleading
  diffs.
- A runtime PR changes schema outside its packet boundary.
- Continuation metadata becomes nested instead of flat.
- A renderer PR introduces direct Node/Electron/shell/git access.
- UI copy changes without `ru/en/es/pt-BR` coverage.
- Required gates fail.
- Unrelated artifacts, secrets, env files, caches, generated build outputs, or
  installers appear in the PR without explicit release ownership.
- Browser-fallback smoke is used as evidence for packaged Electron shell
  behavior.

## Rollback Control

Rollback should move in reverse order of the merged stack whenever possible.

- Docs-tail rollback: revert PRs 16, 15, 14, and 12 as needed; no code or
  package rebuild is implied.
- UI command rollback: revert PR 13, then PR 11, PR 10, and PR 9 as needed.
- Continue/blocked UI rollback: revert PR 8, PR 7, and PR 6 together if the
  desktop mapping contract regresses.
- Runtime rollback: revert PR 5, PR 4, PR 3, and PR 2 in reverse order if the
  runtime contract or policy semantics regress.
- Release rollback: do not refresh installers from docs-only PRs; run package
  and checksum only on a release-owned branch.

## Wave 26 Agent Assignments

- Runtime A26: validate PRs 2-6 in this board, especially dependency order,
  ruff/pytest/eval gates, shared TypeScript escalation, and flat continuation
  metadata.
- Desktop UX U26: validate PRs 7-11 and 13 for evidence, accessibility,
  renderer isolation, localization, and browser-fallback caveat.
- Release R26: validate PR opening state tracking, collaborator/auth blocker,
  one-at-a-time versus stacked-review handling, package criteria, docs-tail
  handling, and public beta blockers.
- QA Q26: validate gate recording, no-unrelated-artifacts policy, i18n 261/4,
  renderer isolation greps, docs-only gates, rollback rules, and stop rules.

## Next Update Trigger

Update this board whenever:

- collaborator auth becomes available;
- a PR is opened and gets a number/URL;
- gates pass or fail;
- an owner signs off;
- a PR merges;
- the queue stops on a blocker.
