# PR Review And CI Triage Runbook

Last sync: 2026-07-12 Europe/Minsk.

This runbook defines how to handle review comments, failing checks, retargeting,
and merge blockers after the sequential PR queue is opened.

Use it with:

- `docs/GITHUB_PR_AUTH_RUNBOOK.md` for collaborator auth and PR opening.
- `docs/PR_MERGE_EXECUTION_BOARD.md` for PR status, gates, signoffs, and
  rollback tracking.
- `docs/SEQUENTIAL_PR_PACKETS.md` for PR-specific scope and verification.
- `docs/STACKED_PR_PLAN.md` for branch order and base/head strategy.
- `docs/PR_OPENING_OPERATOR_QUEUE.md` for the exact order and board update
  packet used immediately after auth.
- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for PR 1 scope, gates, owners, and
  stop rules.
- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for PR 2 runtime redaction
  scope, gates, owners, and stop rules.

## Current Blocker

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- The GitHub connector can read the repository but cannot create PRs because it
  is not a collaborator.

This runbook starts after at least one PR exists. Until then, keep using
`docs/GITHUB_PR_AUTH_RUNBOOK.md`.

## Golden Rules

- Do not merge a PR with failing required gates.
- Do not mark a PR approved without owner signoffs and gate evidence.
- Do not force-push, rebase, delete branches, or rewrite history without an
  explicit user or HQ command.
- Do not broaden a fix beyond the PR's branch scope.
- Do not move a runtime fix into a UI branch, or a UI fix into a release/docs
  branch.
- Do not paste secrets, tokens, `.env` values, private auth logs, or credential
  screenshots into comments, docs, commits, or PR bodies.
- Do not include unrelated artifacts, caches, generated folders, installer
  outputs, logs, or temporary files unless Release explicitly owns that PR.

## First Response To A Red PR

1. Record the PR number and URL in `docs/PR_MERGE_EXECUTION_BOARD.md`.
2. Change the row status to `Gates running`, `Changes requested`, or
   `Blocked: auth` as appropriate.
3. Capture the failing check names and review thread count.
4. Classify the failure using the sections below.
5. Assign the owner lane: Runtime, Desktop UX, Release, or QA/i18n/Security.
6. Rerun the narrow failing gate after a fix, then rerun the relevant full gate
   set before marking the issue resolved.
7. Update the PR body or PR comment with the latest gate evidence after fixes.
8. Stop later PR opening or merging until the blocker is resolved or explicitly
   accepted as non-blocking by the owning lane plus QA.

## Useful Commands After Auth

Run from `D:\Project\GPT`:

```powershell
gh pr list --repo Enkorrin1/gpt --limit 20
gh pr view <number> --repo Enkorrin1/gpt --json number,title,headRefName,baseRefName,isDraft,mergeable,reviewDecision,statusCheckRollup,url
gh pr checks <number> --repo Enkorrin1/gpt
gh pr diff <number> --repo Enkorrin1/gpt --name-only
gh pr diff <number> --repo Enkorrin1/gpt
```

If Actions logs are needed:

```powershell
gh run list --repo Enkorrin1/gpt --branch <head-branch> --limit 5
gh run view <run-id> --repo Enkorrin1/gpt --log-failed
```

Before sharing logs, remove tokens, credentials, local user paths when not
needed, environment values, and unrelated machine details.

## Failure Classification

Auth or permission failure:

- Symptoms: `gh` cannot list PRs, connector cannot write, checks cannot be read,
  or GitHub reports insufficient permission.
- Owner: Release.
- Action: stop PR opening/merge, return to `docs/GITHUB_PR_AUTH_RUNBOOK.md`,
  and do not mark any row as `Open`, `Approved`, or `Merged` until a PR URL and
  permission state are verified.

Wrong base or noisy diff:

- Symptoms: PR includes unrelated prior branches, compares against `main` before
  dependencies merged, or stacked review base is wrong.
- Owner: Release + HQ + QA.
- Action: do not merge. Retarget through GitHub UI when safe, or close/reopen
  with the correct base. Do not force-push or rewrite history without explicit
  command.

Merge conflict:

- Symptoms: GitHub reports conflict or `mergeable` is false.
- Owner: branch owner + QA.
- Action: resolve in the narrowest branch that owns the conflict. If the conflict
  belongs to an earlier dependency branch, fix the earlier branch first and keep
  later branches blocked.

Failed checks:

- Symptoms: any required gate fails or is missing.
- Owner: based on the failing gate below.
- Action: keep PR in `Changes requested` or `Gates running`; do not merge until
  the failing gate is rerun and recorded as passing.

Transient CI failure:

- Symptoms: infrastructure timeout, download/network flake, runner crash, or
  GitHub Actions outage with no product test failure.
- Owner: Release + QA.
- Action: rerun the failing job once, record the rerun reason in the board, and
  treat a repeated failure as a real failed check that needs owner triage.

Review comments:

- Symptoms: requested changes or unresolved review threads.
- Owner: comment area owner.
- Action: respond only after a fix or explicit explanation is ready. Do not mark
  a thread resolved until the reviewer concern is addressed.

## Gate Ownership

Runtime failures:

- Applies to PRs 2-6 and PR 8 when continuation behavior is touched.
- Gates: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`,
  `npm run agent:evals`, and `python -m ruff check agent scripts/run_agent_evals.py`.
- If `packages/shared/src/events.ts` changes, also require `npm run typecheck`
  and `npm run test`.
- Runtime PR order stays fixed: redaction harness, status events, path policy,
  flat resumable continuation contract, then desktop blocked mapping.
- Continuation metadata must stay flat: `canResume`, `resumeStrategy`,
  `resumeReason`, `resumePrompt`, and `continuationId`.
- Stop if a command-chip or structured-chat PR changes Python runtime schema or
  event semantics.

Baseline code PR gates:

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

Desktop UX failures:

- Applies to PRs 6-11 and PR 13.
- Gates: `npm run i18n:check`, `npm run typecheck`, `npm run test`,
  desktop build, renderer isolation grep, strict renderer grep where relevant,
  and the applicable smoke evidence.
- Renderer source must not use direct Node/Electron APIs, raw shell, raw git,
  `fs`, `process`, `ipcRenderer`, `exec`, or `spawn`.
- UI copy must remain covered in `ru`, `en`, `es`, and `pt-BR`.
- Browser-fallback smoke cannot be used as packaged Electron shell coverage.
- Command chip failures must preserve keyboard focus, accessible labels/titles,
  clickable blocked chip semantics, and no-overflow behavior.

Renderer isolation grep:

```bash
rg -n "child_process|ipcRenderer|process\.|require\(" apps/desktop/src
```

QA strict renderer grep:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Release failures:

- Applies to PR 1, docs-tail PRs, package metadata, workflows, installer
  criteria, checksums, and public beta blocker wording.
- Package/checksum refresh is required only for package config, lockfile, icon
  assets, packaging workflow, release docs artifact wording, installer payload
  expectations, or dist installer artifacts.
- If packaging is rerun, regenerate the checksum and mark any previous checksum
  evidence as stale.
- Public beta blockers remain Windows signing, macOS signing/notarization, final
  icon quality, and final public release/update path.
- Do not add generated installers to non-release-owned PRs.

QA/i18n/Security failures:

- Applies to every PR.
- Required baseline: clean status, `git diff --check`, i18n 261 keys across
  `ru/en/es/pt-BR`, no missing keys/placeholders, no unrelated artifacts, and no
  secrets.
- Renderer PRs require isolation grep and strict grep as applicable.
- Docs-only PRs still require `git diff --check` and `npm run i18n:check`.

Docs-only gates:

```bash
git status --short --branch
git diff --check
npm run i18n:check
```

## Fix Policy

Use the smallest fix that satisfies the failing check or review comment.

Allowed:

- A focused commit on the same PR branch.
- A docs-only clarification on a docs-tail branch.
- A test-only update when the product behavior is already correct and the test
  expectation is stale.
- A retarget through the GitHub UI when the base is wrong and no history rewrite
  is needed.

Not allowed without explicit user or HQ command:

- Force-push.
- Rebase.
- Branch deletion.
- Squash or history rewrite.
- Broad refactor.
- Moving changes across ownership lanes.
- Updating generated installer artifacts outside a release-owned PR.
- Committing credentials, env files, caches, local logs, or temporary folders.

## Review Comment Handling

For each actionable review comment:

1. Classify it by owner lane.
2. Confirm it is in scope for the current PR.
3. If in scope, create a focused fix commit and rerun the relevant gates.
4. Reply with a short summary of the fix and gate evidence.
5. If out of scope, reply with the target PR or follow-up owner, and keep the
   current PR blocked only if the reviewer requires it.

Do not resolve a review thread only because a commit was pushed. Resolve it
after the reviewer concern is actually addressed.

## Board Update Format

After every triage action, update `docs/PR_MERGE_EXECUTION_BOARD.md` with:

- PR URL and number.
- Current status: `Gates running`, `Changes requested`, `Approved`, `Merged`, or
  another legend value.
- Failing or passing gate names.
- Failing job name or check link when available.
- Owner lane assigned.
- Resolution or rerun note.
- Retargeting status when base/head changed.
- Latest fix commit, if any.
- Reviewer signoff state.
- Merge readiness state.
- Next action and stop reason, if blocked.

Keep the board update docs-only. If the board is updated after PR opening, commit
it separately from code fixes.

## Retargeting Rules

One-at-a-time merge:

- Each next PR should target `main` only after the previous PR is merged.
- If a PR was opened too early against `main`, retarget or close/reopen before
  review proceeds.

Stacked review:

- Each PR should target the previous numbered branch.
- After lower PRs merge, retarget the remaining PRs to the correct updated base.
- Do not merge a later PR while an earlier dependency PR is red unless Release,
  QA, and the owner lane explicitly accept the risk.

## Stop Rules

Stop PR triage and do not merge when:

- GitHub auth or collaborator permission is missing.
- The PR URL or number cannot be verified.
- Required gates fail or are missing.
- Review requested changes are unresolved.
- Runtime PRs are out of order or continuation metadata becomes nested.
- Renderer code introduces direct Node/Electron/shell/git access.
- UI copy lacks `ru/en/es/pt-BR` coverage.
- Browser-fallback smoke is treated as packaged Electron shell coverage.
- Secrets, env files, caches, temp files, generated build outputs, installer
  artifacts, or unrelated local work appear in the diff.
- A fix requires force-push, rebase, branch deletion, or other destructive Git
  action without explicit user or HQ command.

## Wave 28 Assignments

- Runtime A28: own runtime failure triage for PRs 2-6 and PR 8, including
  pytest, evals, ruff, TypeScript escalation, flat metadata, and dependency
  order.
- Desktop UX U28: own UI failure triage for PRs 6-11 and PR 13, including
  renderer isolation, localization, accessibility, keyboard smoke, and
  browser-fallback caveats.
- Release R28: own auth/checks visibility, retargeting, package/checksum
  criteria, release-owned failures, public beta blockers, and board status.
- QA Q28: own gate completeness, artifact hygiene, no-secret policy, strict
  renderer grep, docs-only gates, stop rules, and no destructive Git actions.
