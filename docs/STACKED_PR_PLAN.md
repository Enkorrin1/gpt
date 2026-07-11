# Sequential PR Plan

Last sync: 2026-07-11 Europe/Minsk.

Release R23 decision: use the aggregate PR only as a review surface. Before
merge, split the accepted stack into sequential PRs so each slice has a clear
owner, gate set, and rollback boundary.

## Current Blocker

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector can read the repository but cannot create PRs because it is
  not a collaborator.

Use a collaborator-authenticated account for all PR opening steps.

## Strategy

Preferred strategy:

1. Open one PR at a time into `main`.
2. Merge only after that PR's gates pass and the owning track signs off.
3. Open the next PR after `main` contains the previous slice.

Alternative stacked-review strategy:

1. Open each PR against the previous branch as its base.
2. Review the whole stack in GitHub.
3. Merge from the bottom of the stack and retarget remaining PRs to `main`.

The preferred strategy is safer for this project because local `main` is still
small and every branch already exists on `origin`.

Use `docs/SEQUENTIAL_PR_PACKETS.md` for ready-to-copy PR titles, bodies, review
focus, verification lists, and rollback notes for each branch in this queue.
Use `docs/PR_MERGE_EXECUTION_BOARD.md` as the live status board after PR
opening starts.
Use `docs/GITHUB_PR_AUTH_RUNBOOK.md` to unblock collaborator auth and safely
start PR opening.
Use `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` after PR opening to handle review
comments, failing checks, retargeting, and merge blockers.
Use `docs/PR_OPENING_OPERATOR_QUEUE.md` as the authenticated operator checklist
for first PR smoke, one-at-a-time order, stacked-review bases, and board
updates.
Use `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for the first PR's exact launch
packet and owner signoffs.
Use `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for the second PR's runtime
redaction launch packet and owner signoffs.

## Sequential PR Queue

| Order | Head branch | Base | Owner | Purpose | Required gates |
| --- | --- | --- | --- | --- | --- |
| 1 | `codex/beta-safety-release` | `main` | Release + QA | Beta safety gates, release handoff, baseline hardening | full gate set, package only if release artifacts change |
| 2 | `codex/runtime-redaction-harness` | `main` after 1 | Runtime + QA | Runtime event redaction harness | pytest, agent evals, full gate set |
| 3 | `codex/runtime-status-events` | `main` after 2 | Runtime + QA | Retry/status events contract | pytest, agent evals, full gate set |
| 4 | `codex/runtime-path-policy` | `main` after 3 | Runtime + QA | Edit proposal path policy | pytest, agent evals, full gate set |
| 5 | `codex/runtime-resume-contract` | `main` after 4 | Runtime + QA | Flat resumable continuation metadata | pytest, agent evals, no nested resume blob |
| 6 | `codex/desktop-blocked-mapping` | `main` after 5 | Runtime + Desktop + QA | Persist resumable runs as blocked tasks | full gate set, task persistence tests |
| 7 | `codex/renderer-blocked-resume` | `main` after 6 | Desktop UX + QA | Surface resumable blocked runs in UI | full gate set, renderer isolation grep, visual smoke |
| 8 | `codex/blocked-run-continue` | `main` after 7 | Desktop UX + Runtime + QA | Wire guarded Continue action | full gate set, renderer isolation grep |
| 9 | `codex/structured-chat-commands` | `main` after 8 | Desktop UX + QA | Structured chat command routing | i18n, Vitest parser coverage, renderer isolation grep |
| 10 | `codex/command-affordance-chips` | `main` after 9 | Desktop UX + QA | Composer command chips | i18n, Vitest, visual smoke |
| 11 | `codex/command-chip-state-model` | `main` after 10 | Desktop UX + QA | Chip state semantics and helper coverage | i18n, Vitest, accessibility smoke |
| 12 | `codex/stack-merge-readiness` | `main` after 11 | HQ + Release + QA | Merge readiness packet | `git diff --check`, i18n |
| 13 | `codex/native-chip-keyboard-smoke` | `main` after 12 | Desktop UX + QA | Initial locale, localized chip keyboard smoke, PR handoff packet | full gate set, built-renderer smoke |
| 14 | `codex/sequential-pr-plan` | `main` after 13 | HQ + Release + QA | Sequential PR plan and review split | docs gates |

Wave 25 adds an optional docs-only tail branch,
`codex/sequential-pr-packets`, on top of `codex/sequential-pr-plan`. It can be
folded into PR 14 or opened last with docs-only gates.
Wave 26 adds another docs-only tail branch, `codex/pr-merge-execution-board`,
for live PR status tracking; fold it into the final docs tail or open it last.
Wave 27 adds `codex/github-auth-pr-runbook` as another docs-only tail branch for
auth unblock and safe PR-opening commands.
Wave 28 adds `codex/pr-review-ci-triage` as another docs-only tail branch for
review and CI triage after PR opening.
Wave 29 adds `codex/pr-opening-operator-queue` as another docs-only tail branch
for the exact authenticated PR-opening queue.
Wave 30 adds `codex/pr1-beta-safety-launch-packet` as another docs-only tail
branch for the first PR launch packet.
Wave 31 adds `codex/pr2-runtime-redaction-launch-packet` as another docs-only
tail branch for the second PR launch packet.

## Manual PR URLs

Open these from a signed-in collaborator account in order if opening one PR at
a time after each prior merge:

1. `https://github.com/Enkorrin1/gpt/compare/main...codex/beta-safety-release?quick_pull=1`
2. `https://github.com/Enkorrin1/gpt/compare/main...codex/runtime-redaction-harness?quick_pull=1`
3. `https://github.com/Enkorrin1/gpt/compare/main...codex/runtime-status-events?quick_pull=1`
4. `https://github.com/Enkorrin1/gpt/compare/main...codex/runtime-path-policy?quick_pull=1`
5. `https://github.com/Enkorrin1/gpt/compare/main...codex/runtime-resume-contract?quick_pull=1`
6. `https://github.com/Enkorrin1/gpt/compare/main...codex/desktop-blocked-mapping?quick_pull=1`
7. `https://github.com/Enkorrin1/gpt/compare/main...codex/renderer-blocked-resume?quick_pull=1`
8. `https://github.com/Enkorrin1/gpt/compare/main...codex/blocked-run-continue?quick_pull=1`
9. `https://github.com/Enkorrin1/gpt/compare/main...codex/structured-chat-commands?quick_pull=1`
10. `https://github.com/Enkorrin1/gpt/compare/main...codex/command-affordance-chips?quick_pull=1`
11. `https://github.com/Enkorrin1/gpt/compare/main...codex/command-chip-state-model?quick_pull=1`
12. `https://github.com/Enkorrin1/gpt/compare/main...codex/stack-merge-readiness?quick_pull=1`
13. `https://github.com/Enkorrin1/gpt/compare/main...codex/native-chip-keyboard-smoke?quick_pull=1`
14. `https://github.com/Enkorrin1/gpt/compare/main...codex/sequential-pr-plan?quick_pull=1`

Optional docs tail:

- `https://github.com/Enkorrin1/gpt/compare/main...codex/sequential-pr-packets?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/pr-merge-execution-board?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/github-auth-pr-runbook?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/pr-review-ci-triage?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/pr-opening-operator-queue?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/pr1-beta-safety-launch-packet?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/main...codex/pr2-runtime-redaction-launch-packet?quick_pull=1`

After each merge, refresh the next comparison URL so GitHub compares against the
updated `main`.

If opening the whole stack for review before merging, use the previous branch as
the base:

1. `https://github.com/Enkorrin1/gpt/compare/main...codex/beta-safety-release?quick_pull=1`
2. `https://github.com/Enkorrin1/gpt/compare/codex/beta-safety-release...codex/runtime-redaction-harness?quick_pull=1`
3. `https://github.com/Enkorrin1/gpt/compare/codex/runtime-redaction-harness...codex/runtime-status-events?quick_pull=1`
4. `https://github.com/Enkorrin1/gpt/compare/codex/runtime-status-events...codex/runtime-path-policy?quick_pull=1`
5. `https://github.com/Enkorrin1/gpt/compare/codex/runtime-path-policy...codex/runtime-resume-contract?quick_pull=1`
6. `https://github.com/Enkorrin1/gpt/compare/codex/runtime-resume-contract...codex/desktop-blocked-mapping?quick_pull=1`
7. `https://github.com/Enkorrin1/gpt/compare/codex/desktop-blocked-mapping...codex/renderer-blocked-resume?quick_pull=1`
8. `https://github.com/Enkorrin1/gpt/compare/codex/renderer-blocked-resume...codex/blocked-run-continue?quick_pull=1`
9. `https://github.com/Enkorrin1/gpt/compare/codex/blocked-run-continue...codex/structured-chat-commands?quick_pull=1`
10. `https://github.com/Enkorrin1/gpt/compare/codex/structured-chat-commands...codex/command-affordance-chips?quick_pull=1`
11. `https://github.com/Enkorrin1/gpt/compare/codex/command-affordance-chips...codex/command-chip-state-model?quick_pull=1`
12. `https://github.com/Enkorrin1/gpt/compare/codex/command-chip-state-model...codex/stack-merge-readiness?quick_pull=1`
13. `https://github.com/Enkorrin1/gpt/compare/codex/stack-merge-readiness...codex/native-chip-keyboard-smoke?quick_pull=1`
14. `https://github.com/Enkorrin1/gpt/compare/codex/native-chip-keyboard-smoke...codex/sequential-pr-plan?quick_pull=1`

Optional docs tail:

- `https://github.com/Enkorrin1/gpt/compare/codex/sequential-pr-plan...codex/sequential-pr-packets?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/sequential-pr-packets...codex/pr-merge-execution-board?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/pr-merge-execution-board...codex/github-auth-pr-runbook?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/github-auth-pr-runbook...codex/pr-review-ci-triage?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/pr-review-ci-triage...codex/pr-opening-operator-queue?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/pr-opening-operator-queue...codex/pr1-beta-safety-launch-packet?quick_pull=1`
- `https://github.com/Enkorrin1/gpt/compare/codex/pr1-beta-safety-launch-packet...codex/pr2-runtime-redaction-launch-packet?quick_pull=1`

## `gh` Commands After Auth

After `gh auth login` succeeds with a collaborator account, create draft PRs one
at a time:

```powershell
gh pr create --draft --base main --head codex/beta-safety-release --title "Prepare beta safety gates and release handoff" --body-file docs/STACKED_PR_PLAN.md
```

For later branches, replace `--head` and title using the queue above after the
previous PR merges. Use `docs/SEQUENTIAL_PR_PACKETS.md` for the per-branch PR
body instead of this plan when opening sequential PRs.

Do not create all sequential PRs against `main` at once unless reviewers accept
the noisy diffs caused by stacked branch ancestry.

## Gate Policy

Run before every code-bearing PR merge:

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

Runtime PRs also run:

```bash
python -m ruff check agent scripts/run_agent_evals.py
```

QA's stricter renderer grep may also be used:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Expected result: no matches in renderer source.

Localization expectation: `npm run i18n:check` should report 261 keys across
`ru`, `en`, `es`, and `pt-BR`, with no missing keys or placeholder mismatch.

Artifact hygiene: do not include caches, temporary folders, generated build
outputs, env files, tokens, or installer artifacts unless the release owner
explicitly includes them in a release-owned PR.

Run `npm run package` only when release/package/icon/installer artifacts change
or when Release explicitly requests a fresh beta handoff artifact.

Docs-only PRs may use:

```bash
git status --short --branch
git diff --check
npm run i18n:check
```

## Owner Review Checklist

- Runtime: approve PRs 2-6 and any PR that references continuation semantics.
- Desktop UX: approve PRs 7-11 and PR 13.
- Release: approve PRs 1, 12, 14, and any package/release wording change.
- QA/i18n/Security: approve every PR, with extra attention to renderer isolation,
  i18n completeness, secret hygiene, and unrelated artifact exclusion.

## Rollback

- Revert in reverse PR order whenever possible.
- Runtime contract rollback must also account for desktop consumers of flat
  continuation metadata.
- Command chip rollback can stop at PR 9 if structured command routing remains
  desirable without visible chips.
- Wave 22 smoke is built-renderer browser fallback coverage, not packaged
  Electron shell coverage; package-level regressions require Release smoke.
- Release/docs rollback must not refresh installer artifacts unless Release owns
  that change explicitly.
