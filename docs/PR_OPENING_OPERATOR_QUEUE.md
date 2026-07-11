# PR Opening Operator Queue

Last sync: 2026-07-12 Europe/Minsk.

This file is the last-mile operator checklist for opening the sequential PR
queue once a collaborator-authenticated GitHub path exists.

Use it with:

- `docs/GITHUB_PR_AUTH_RUNBOOK.md` for auth and no-secret handling.
- `docs/SEQUENTIAL_PR_PACKETS.md` for exact PR titles and bodies.
- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for the first PR's exact launch
  packet, scope snapshot, owner assignments, and board note.
- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for the second PR's runtime
  redaction launch packet, gates, and owner signoffs.
- `docs/PR_MERGE_EXECUTION_BOARD.md` for live status after each PR URL exists.
- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` for failed checks, review comments,
  retargeting, and merge blockers after PRs open.
- `docs/STACKED_PR_PLAN.md` for the base/head strategy.

## Current External State

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- GitHub connector is read-only for this repository and cannot create PRs.
- Public branch view shows the latest docs-tail branches, including
  `codex/pr-opening-operator-queue`, as active branches.

Until auth changes, the queue status remains `Blocked: auth`.

## Operator Rule

Prefer one-at-a-time PR opening and merge:

1. Open PR 1 into `main`.
2. Wait for gates and owner signoffs.
3. Merge PR 1.
4. Open PR 2 into the updated `main`.
5. Continue in order.

Use stacked review only if reviewers explicitly accept reviewing the whole stack
before merge. In stacked review, each PR after PR 1 must target the previous
numbered branch, not `main`.

Do not open every branch against `main` at once. That creates noisy diffs because
these branches are stacked locally.

## Auth Preflight

Run these before opening the first PR:

```powershell
git status --short --branch
git fetch origin --prune
gh auth status
gh pr list --repo Enkorrin1/gpt --limit 20
```

Accepted auth paths:

- Signed-in GitHub web UI with collaborator permissions.
- Local `gh auth login` using a collaborator account.
- GitHub connector identity granted collaborator permissions.

Never paste tokens, auth codes, `.env` values, credential screenshots, or full
auth logs into docs, PR bodies, comments, commits, or chat.

## First PR Smoke

Open only PR 1 first:

- Base: `main`
- Head: `codex/beta-safety-release`
- Title/body: copy PR 1 from `docs/SEQUENTIAL_PR_PACKETS.md`
- Launch packet: use `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md`
- Initial state: draft
- Board row: update `docs/PR_MERGE_EXECUTION_BOARD.md` immediately after the PR
  URL exists

Manual web URL:

```text
https://github.com/Enkorrin1/gpt/compare/main...codex/beta-safety-release?quick_pull=1
```

After PR 1 opens, record:

- PR URL and number.
- Actual base/head.
- Draft or ready state.
- Initial checks visible or not visible.
- Owner lanes notified.
- Next gate command or blocker.

Do not open PR 2 until PR 1 is confirmed open and the board has a PR URL.

## One-At-A-Time Queue

| Order | Head branch | Base when opening | Owners | Open condition |
| --- | --- | --- | --- | --- |
| 1 | `codex/beta-safety-release` | `main` | Release + QA | Auth available |
| 2 | `codex/runtime-redaction-harness` | updated `main` after 1 | Runtime + QA | PR 1 merged |
| 3 | `codex/runtime-status-events` | updated `main` after 2 | Runtime + QA | PR 2 merged |
| 4 | `codex/runtime-path-policy` | updated `main` after 3 | Runtime + QA | PR 3 merged |
| 5 | `codex/runtime-resume-contract` | updated `main` after 4 | Runtime + QA | PR 4 merged |
| 6 | `codex/desktop-blocked-mapping` | updated `main` after 5 | Runtime + Desktop UX + QA | PR 5 merged |
| 7 | `codex/renderer-blocked-resume` | updated `main` after 6 | Desktop UX + QA | PR 6 merged |
| 8 | `codex/blocked-run-continue` | updated `main` after 7 | Desktop UX + Runtime + QA | PR 7 merged |
| 9 | `codex/structured-chat-commands` | updated `main` after 8 | Desktop UX + QA | PR 8 merged |
| 10 | `codex/command-affordance-chips` | updated `main` after 9 | Desktop UX + QA | PR 9 merged |
| 11 | `codex/command-chip-state-model` | updated `main` after 10 | Desktop UX + QA | PR 10 merged |
| 12 | `codex/stack-merge-readiness` | updated `main` after 11 | HQ + Release + QA | PR 11 merged |
| 13 | `codex/native-chip-keyboard-smoke` | updated `main` after 12 | Desktop UX + QA | PR 12 merged |
| 14 | `codex/sequential-pr-plan` | updated `main` after 13 | HQ + Release + QA | PR 13 merged |
| 15 | `codex/sequential-pr-packets` | updated `main` after 14 | HQ + Release + QA | PR 14 merged, or fold into PR 14 |
| 16 | `codex/pr-merge-execution-board` | updated `main` after 15 | HQ + Release + QA | PR 15 merged, or fold into final docs tail |
| 17 | `codex/github-auth-pr-runbook` | updated `main` after 16 | HQ + Release + QA | PR 16 merged, or fold into final docs tail |
| 18 | `codex/pr-review-ci-triage` | updated `main` after 17 | HQ + Release + QA | PR 17 merged, or fold into final docs tail |
| 19 | `codex/pr-opening-operator-queue` | updated `main` after 18 | HQ + Release + QA | PR 18 merged, or fold into final docs tail |
| 20 | `codex/pr1-beta-safety-launch-packet` | updated `main` after 19 | HQ + Release + QA | PR 19 merged, or fold into final docs tail |
| 21 | `codex/pr2-runtime-redaction-launch-packet` | updated `main` after 20 | HQ + Runtime + QA | PR 20 merged, or fold into final docs tail |

## Stacked-Review Bases

Use this only when reviewers want all PRs visible before the first merge.

| Order | Head branch | Stacked-review base |
| --- | --- | --- |
| 1 | `codex/beta-safety-release` | `main` |
| 2 | `codex/runtime-redaction-harness` | `codex/beta-safety-release` |
| 3 | `codex/runtime-status-events` | `codex/runtime-redaction-harness` |
| 4 | `codex/runtime-path-policy` | `codex/runtime-status-events` |
| 5 | `codex/runtime-resume-contract` | `codex/runtime-path-policy` |
| 6 | `codex/desktop-blocked-mapping` | `codex/runtime-resume-contract` |
| 7 | `codex/renderer-blocked-resume` | `codex/desktop-blocked-mapping` |
| 8 | `codex/blocked-run-continue` | `codex/renderer-blocked-resume` |
| 9 | `codex/structured-chat-commands` | `codex/blocked-run-continue` |
| 10 | `codex/command-affordance-chips` | `codex/structured-chat-commands` |
| 11 | `codex/command-chip-state-model` | `codex/command-affordance-chips` |
| 12 | `codex/stack-merge-readiness` | `codex/command-chip-state-model` |
| 13 | `codex/native-chip-keyboard-smoke` | `codex/stack-merge-readiness` |
| 14 | `codex/sequential-pr-plan` | `codex/native-chip-keyboard-smoke` |
| 15 | `codex/sequential-pr-packets` | `codex/sequential-pr-plan` |
| 16 | `codex/pr-merge-execution-board` | `codex/sequential-pr-packets` |
| 17 | `codex/github-auth-pr-runbook` | `codex/pr-merge-execution-board` |
| 18 | `codex/pr-review-ci-triage` | `codex/github-auth-pr-runbook` |
| 19 | `codex/pr-opening-operator-queue` | `codex/pr-review-ci-triage` |
| 20 | `codex/pr1-beta-safety-launch-packet` | `codex/pr-opening-operator-queue` |
| 21 | `codex/pr2-runtime-redaction-launch-packet` | `codex/pr1-beta-safety-launch-packet` |

After lower PRs merge, retarget the remaining stack to the updated base before
merge. Do not force-push, rebase, delete branches, or rewrite history without an
explicit user or HQ command.

## Owner Handoff

Runtime:

- Watch PRs 2-6 and PR 8.
- Block if runtime order changes, `packages/shared/src/events.ts` lacks
  TypeScript escalation, or continuation metadata becomes nested.
- Required gates: pytest, agent evals, ruff, plus shared TypeScript gates when
  event contracts change.

Desktop UX:

- Watch PRs 6-11 and PR 13.
- Block on renderer direct Node/Electron/shell/git access, missing localized UI
  evidence, command chip focus/accessibility regressions, or browser fallback
  being treated as packaged Electron shell coverage.

Release:

- Own auth, PR creation, base/head correctness, transient CI classification,
  package/checksum criteria, public beta blockers, and board row updates.
- Do not refresh installer artifacts or checksums for this docs-only queue.

QA/i18n/Security:

- Watch every PR.
- Block on missing gates, unresolved review changes, secrets, unrelated
  artifacts, i18n mismatch, renderer isolation failure, or destructive Git
  proposals.
- Require focused rerun after a fix and relevant full gate rerun before
  approval.

## Board Update Packet

After opening any PR, add this information to
`docs/PR_MERGE_EXECUTION_BOARD.md`:

```text
PR <order>:
- URL:
- Base/head:
- Draft or ready:
- Checks visible:
- Failing check, if any:
- Owner lane:
- Required gates:
- Latest fix commit:
- Reviewer state:
- Merge readiness:
- Next action:
```

If the operator cannot update the board in the same branch as the PR fix, add a
comment to the PR with the same fields and queue a docs-only board update after
the current PR is stable.

## Stop Rules

Stop opening or merging when:

- Auth or collaborator permission is missing.
- The PR URL or number cannot be verified.
- A PR base/head differs from this queue without an explicit retargeting note.
- Any required gate fails or is missing.
- Review requested changes are unresolved.
- Runtime continuation metadata becomes nested.
- Renderer code introduces direct Node/Electron/shell/git access.
- UI strings lose `ru`, `en`, `es`, or `pt-BR` coverage.
- Secrets, env files, caches, generated folders, logs, or installer artifacts
  appear outside an explicitly release-owned PR.
