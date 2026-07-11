# PR 2 Runtime Redaction Launch Packet

Last sync: 2026-07-12 Europe/Minsk.

This packet is the launch checklist for the second sequential PR:
`codex/runtime-redaction-harness`.

Use it with:

- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for the prerequisite PR 1 gate.
- `docs/PR_OPENING_OPERATOR_QUEUE.md` for queue order and base strategy.
- `docs/SEQUENTIAL_PR_PACKETS.md` for the canonical PR 2 title and body.
- `docs/PR_MERGE_EXECUTION_BOARD.md` for row updates after the PR URL exists.
- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` for failed checks or review comments.

## Current External State

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN`.
- `origin/codex/runtime-redaction-harness` exists and points to
  `7b195e1 Add runtime event redaction harness`.
- PR 2 must not open in the one-at-a-time flow until PR 1 is merged into
  `main`. In stacked review, PR 2 targets `codex/beta-safety-release`.

## PR Target

Preferred one-at-a-time flow:

- Base: updated `main` after PR 1 merges
- Head: `codex/runtime-redaction-harness`
- Initial state: draft

Stacked-review flow:

- Base: `codex/beta-safety-release`
- Head: `codex/runtime-redaction-harness`
- Initial state: draft

Stacked-review compare URL:

```text
https://github.com/Enkorrin1/gpt/compare/codex/beta-safety-release...codex/runtime-redaction-harness?quick_pull=1
```

Do not open PR 3 until PR 2 has a verified URL, the board row is updated, and
Runtime plus QA agree that the next runtime PR can start.

## Scope Snapshot

Local comparison used for this packet:

```powershell
git diff --stat origin/codex/beta-safety-release...origin/codex/runtime-redaction-harness
git diff --name-only origin/codex/beta-safety-release...origin/codex/runtime-redaction-harness
git log --oneline origin/codex/beta-safety-release..origin/codex/runtime-redaction-harness
```

Observed PR 2 scope:

- Runtime event redaction implementation in `agent/ai_dev_agent/events.py`.
- Small runtime emission integration in `agent/ai_dev_agent/runtime.py`.
- Test harness setup in `agent/tests/conftest.py`.
- Runtime event redaction coverage in `agent/tests/test_events.py`.
- Runtime event safety coverage in `agent/tests/test_runtime.py`.

Observed PR 2 file list:

```text
agent/ai_dev_agent/events.py
agent/ai_dev_agent/runtime.py
agent/tests/conftest.py
agent/tests/test_events.py
agent/tests/test_runtime.py
```

This PR should stay Python runtime/test only. It must not add renderer UI,
localized UI copy, package metadata, installer artifacts, GitHub auth behavior,
or continuation metadata that belongs to later runtime PRs.

## PR Title

```text
Add runtime event redaction harness
```

## PR Body

```markdown
## Summary

- adds focused runtime coverage for redacting sensitive values from events/log-like payloads
- establishes the harness used by later retry/status and blocked/resume runtime work
- keeps provider-specific behavior behind existing runtime adapters

## Verification

- git status --short --branch
- git diff --check
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- python -m ruff check agent scripts/run_agent_evals.py
- npm run i18n:check
- npm run typecheck, if shared TypeScript contracts changed
- npm run test, if shared TypeScript contracts changed

## Review Focus

- no secrets or raw credentials are exposed in emitted runtime data
- test fixtures do not introduce real tokens
- redaction rules are reusable by later runtime status/resume work

## Rollback

Revert before retry/status runtime PRs if the harness shape needs to change.
```

## Pre-Open Checklist

Run from `D:\Project\GPT` after collaborator auth is available:

```powershell
git status --short --branch
git fetch origin --prune
git branch -r --list origin/codex/runtime-redaction-harness
gh auth status
gh pr list --repo Enkorrin1/gpt --limit 20
```

Stop if a PR for `codex/runtime-redaction-harness` already exists. Update the
board with the existing PR URL instead of opening a duplicate.

## Required Gates Before Merge

Runtime gates:

```bash
git status --short --branch
git diff --check
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
npm run agent:evals
python -m ruff check agent scripts/run_agent_evals.py
npm run i18n:check
```

Shared TypeScript escalation is required only if the PR changes
`packages/shared/src/events.ts` or another TypeScript contract:

```bash
npm run typecheck
npm run test
```

No package, installer, checksum, renderer smoke, or UI locale-file review is
required for this PR unless the diff expands beyond the observed runtime scope.
The repository i18n check remains a baseline gate.

## Owner Assignments

Runtime A31:

- Own PR 2 scope, redaction API shape, pytest coverage, eval evidence, and ruff
  result.
- Confirm test fixtures use fake secrets only and never introduce real tokens.
- Confirm redaction behavior is reusable by PR 3 retry/status events without
  forcing PR 3 changes into PR 2.

Desktop UX U31:

- No code ownership for PR 2.
- Confirm no renderer, preload, IPC, UI copy, locale dictionary, or desktop
  layout files are present in the PR 2 diff.
- Block if UI behavior is added to this runtime-only slice.

Release R31:

- No package or installer ownership for PR 2.
- Confirm no package metadata, icon assets, workflow/package config, generated
  installer artifacts, or checksum refresh are included.
- Confirm the PR stays draft until runtime and QA gate evidence is attached.

QA Q31:

- Own no-secret/no-artifact audit, fake-token fixture review, runtime gate
  evidence, and board row completeness.
- Require PR 1 dependency state to be recorded before PR 2 merge.
- Block PR 3 until PR 2 URL, gates, Runtime signoff, QA signoff, and merge or
  stacked-review status are recorded.

## Board Update Packet

After PR 2 opens, update `docs/PR_MERGE_EXECUTION_BOARD.md` row 2 or add this
note:

```text
PR 2:
- URL:
- Base/head:
- Draft or ready:
- Checks visible:
- Gate state:
- Runtime signoff:
- QA signoff:
- UX no-scope note:
- Release no-package note:
- Reviewer state:
- Merge readiness:
- Next action:
```

## Stop Rules

Stop PR 2 opening or merge when:

- GitHub auth or collaborator permission is missing.
- PR 1 is not merged in one-at-a-time flow and reviewers did not choose stacked
  review.
- A duplicate PR already exists for `codex/runtime-redaction-harness`.
- The PR base is not the updated `main` or `codex/beta-safety-release`, depending
  on the selected flow.
- Runtime pytest, agent evals, ruff, or `git diff --check` fail.
- A real token, credential, `.env` value, auth log, or secret-like fixture enters
  the diff.
- Renderer, UI locale, package, installer, checksum, or GitHub auth files enter
  the diff without HQ reopening PR 2 scope.
- Reviewer requested changes are unresolved.
