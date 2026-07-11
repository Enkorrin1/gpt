# Sequential PR Packets

Last sync: 2026-07-11 Europe/Minsk.

This file contains ready-to-copy title and body text for the sequential PR
queue in `docs/STACKED_PR_PLAN.md`.

Use `docs/PR_MERGE_EXECUTION_BOARD.md` to track actual PR numbers, gate results,
owner signoffs, merge status, and blockers after PR opening starts.
Use `docs/PR_OPENING_OPERATOR_QUEUE.md` for the authenticated first PR smoke,
one-at-a-time order, stacked-review bases, and board update packet.
Use `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` for the first PR's exact launch
packet and owner signoffs.
Use `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` for the second PR's runtime
redaction launch packet and owner signoffs.

## Current Blocker

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- The GitHub connector can read the repository but cannot create PRs because it
  is not a collaborator.

Use a collaborator-authenticated path for PR creation: signed-in GitHub web UI,
local `gh auth login`, or connector collaborator access.

## How To Use

Preferred flow:

1. Open PR 1 into `main`.
2. Merge only after its gate set is green and owners sign off.
3. Open the next PR into the updated `main`.
4. Repeat until the docs tail is merged.

Stacked-review flow:

1. Open each PR against the previous branch as its base.
2. Review the complete stack in GitHub.
3. Merge from the bottom and retarget remaining PRs to `main`.

Do not create every stacked branch against `main` at once unless reviewers
explicitly accept noisy diffs.

The Wave 25 branch `codex/sequential-pr-packets` is docs-only. It can either be
folded into the final `codex/sequential-pr-plan` PR or opened as a final tail PR
after the plan branch.

## Base And Head Rule

For every packet below, the `head` branch is the branch named in the packet
heading.

Preferred one-at-a-time merge:

- Base is `main` after all previous numbered PRs have merged.

Stacked review before merge:

- PR 1 base is `main`.
- Every later PR base is the previous numbered branch.
- The optional Wave 25 tail base is `codex/sequential-pr-plan`.

## Shared Safety Caveats

- PR creation is not complete until a collaborator-authenticated account opens
  the PR.
- The aggregate review PR is not the preferred merge vehicle; use sequential PRs
  for merge unless reviewers explicitly accept the larger aggregate risk.
- Renderer actions must go through the guarded dispatcher and preload IPC.
- Renderer PRs must not introduce raw shell, raw git, Node, Electron, `fs`, or
  process access in `apps/desktop/src`.
- Command, chip, Continue, commit, push, and PR actions must not bypass
  auth/default-branch/dirty-tree/review/PR-readiness gates.
- Browser-fallback smoke is not packaged Electron shell coverage.

## Package And Release Rule

Do not rebuild installers or refresh checksums unless package config, lockfile,
icon assets, packaging workflow, release docs artifact wording, installer
payload expectations, or dist installer artifacts change.

Public beta blockers remain Windows signing, macOS signing/notarization, final
icon quality, and final public release/update path.

## Shared Code PR Gates

Use this list for code-bearing PRs unless the packet narrows or expands it:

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

QA strict renderer grep:

```powershell
rg -n "from ['\"]node:|require\(|process\.|child_process|fs\.|ipcRenderer|shell\.|exec\(|spawn\(" apps/desktop/src
```

Expected strict grep result: no matches in renderer source.

Docs-only PR gates:

```bash
git status --short --branch
git diff --check
npm run i18n:check
```

Localization expectation: `npm run i18n:check` should report 261 keys across
`ru`, `en`, `es`, and `pt-BR`, with no missing keys or placeholder mismatch.

Artifact hygiene: do not include caches, temporary folders, generated build
outputs, env files, tokens, or installer artifacts unless Release explicitly
owns that PR.

## PR 1: `codex/beta-safety-release`

Title:

```text
Prepare beta safety gates and release handoff
```

Body:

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

Owners: Release + QA.

## PR 2: `codex/runtime-redaction-harness`

Title:

```text
Add runtime event redaction harness
```

Body:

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

Owners: Runtime + QA.

## PR 3: `codex/runtime-status-events`

Title:

```text
Add runtime retry and status events
```

Body:

```markdown
## Summary

- adds explicit runtime progress states for retrying, tests_failed, needs_user_action, and blocked outcomes
- makes failed-test continuation and policy-block states observable to desktop consumers
- preserves existing event safety and redaction behavior from the previous runtime PR

## Verification

- git status --short --branch
- git diff --check
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- python -m ruff check agent scripts/run_agent_evals.py
- npm run i18n:check
- npm run typecheck, if packages/shared/src/events.ts changed
- npm run test, if packages/shared/src/events.ts changed

## Review Focus

- event names and payloads are stable enough for desktop mapping
- retryable failed tests do not masquerade as successful completion
- blocked/user-action outcomes are explicit and redacted

## Rollback

Revert before path-policy or resumable-contract PRs if runtime status semantics
need another pass.
```

Owners: Runtime + QA.

## PR 4: `codex/runtime-path-policy`

Title:

```text
Add runtime edit proposal path policy
```

Body:

```markdown
## Summary

- enforces edit-proposal path policy for repository-scoped runtime writes
- reports policy blocks through the runtime status path instead of silent failure
- keeps destructive or out-of-repository behavior behind explicit approval boundaries

## Verification

- git status --short --branch
- git diff --check
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- python -m ruff check agent scripts/run_agent_evals.py
- npm run i18n:check

## Review Focus

- writes outside the selected repository are blocked or routed to approval
- user/repository text is treated as untrusted input
- blocked policy events remain safe for desktop display

## Rollback

Revert before resumable-contract PRs if policy-block semantics need to change.
```

Owners: Runtime + QA.

## PR 5: `codex/runtime-resume-contract`

Title:

```text
Add runtime resumable continuation contract
```

Body:

```markdown
## Summary

- adds flat resumable continuation metadata for blocked or user-action runtime outcomes
- keeps metadata explicit with fields such as canResume, resumeStrategy, resumeReason, resumePrompt, and continuationId
- avoids nested resume blobs so desktop persistence and renderer consumers remain simple

## Verification

- git status --short --branch
- git diff --check
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- python -m ruff check agent scripts/run_agent_evals.py
- npm run i18n:check
- npm run typecheck
- npm run test

## Review Focus

- continuation metadata remains flat and redacted
- blocked outcomes are distinguishable from terminal failed outcomes
- shared event contracts do not regress existing TaskRecordStatus=blocked behavior

## Rollback

Revert before desktop blocked mapping if the runtime continuation contract is
not accepted.
```

Owners: Runtime + QA.

## PR 6: `codex/desktop-blocked-mapping`

Title:

```text
Persist resumable blocked runs as tasks
```

Body:

```markdown
## Summary

- maps runtime blocked or resumable outcomes into persistent desktop task status
- records blocked tasks without flattening them into failed or review states
- keeps renderer changes out of this slice so persistence can be reviewed alone

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build

## Review Focus

- TaskStore persistence handles blocked state and migrations safely
- runtime blocked/resumable payloads persist as blocked, not failed or review
- no renderer UI copy or broad UX changes are mixed into this PR

## Rollback

Revert before renderer blocked/resume PRs if task persistence semantics need to
change.
```

Owners: Runtime + Desktop UX + QA.

## PR 7: `codex/renderer-blocked-resume`

Title:

```text
Surface resumable blocked runs in the desktop UI
```

Body:

```markdown
## Summary

- surfaces blocked and resumable task states in the desktop cockpit
- shows honest blocked/failed/loading/empty states without fake execution
- preserves renderer isolation by using existing preload IPC boundaries only

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build
- renderer isolation grep in apps/desktop/src
- visual smoke for blocked/resumable state

## Review Focus

- all new UI strings are localized in ru, en, es, and pt-BR
- blocked UI does not imply work succeeded
- no direct renderer Node/Electron APIs are introduced

## Rollback

Revert before guarded Continue if blocked/resume presentation needs to change.
```

Owners: Desktop UX + QA.

## PR 8: `codex/blocked-run-continue`

Title:

```text
Wire guarded blocked-run Continue
```

Body:

```markdown
## Summary

- wires a guarded Continue action for resumable blocked runs
- routes continuation through existing desktop/preload/run boundaries
- keeps destructive actions behind existing approval and branch safety rules

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build
- renderer isolation grep in apps/desktop/src

## Review Focus

- Continue is unavailable or recoverably blocked when the run is not resumable
- browser/no-bridge fallback does not fake successful execution
- loading/error states are visible and localized

## Rollback

Revert before structured chat commands if continuation routing needs another
iteration.
```

Owners: Desktop UX + Runtime + QA.

## PR 9: `codex/structured-chat-commands`

Title:

```text
Add structured chat command routing
```

Body:

```markdown
## Summary

- adds typed composer command routing for run tests, commit, push, create PR, and commit and push
- recognizes Russian commands with real UTF-8 Cyrillic text
- routes commands through existing guarded desktop actions instead of bypassing safety checks

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- renderer isolation grep in apps/desktop/src

## Review Focus

- parser tests cover English, Russian, and negative prompt cases
- normal user prompts do not accidentally execute commands
- default branch, dirty-tree, active-run, auth, and PR readiness guards still own execution

## Rollback

Revert before command-chip PRs if command routing semantics need to change.
```

Owners: Desktop UX + QA.

## PR 10: `codex/command-affordance-chips`

Title:

```text
Add composer command affordances
```

Body:

```markdown
## Summary

- adds compact composer chips for tests, commit, push, create PR, and commit and push
- routes every chip through the structured command dispatcher and existing guards
- keeps blocked chips honest by surfacing localized blocker feedback instead of fake success

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build
- renderer isolation grep in apps/desktop/src
- visual smoke at 1240x760 for chip layout and overflow

## Review Focus

- chip labels, titles, and aria labels are localized in ru, en, es, and pt-BR
- chips stay inside the composer and do not cover input text
- disabled-looking blocked states still route to the guarded blocker message

## Rollback

Revert before chip state model if visible affordances need design changes.
```

Owners: Desktop UX + QA.

## PR 11: `codex/command-chip-state-model`

Title:

```text
Refine command chip state semantics
```

Body:

```markdown
## Summary

- moves command chip gate, label, title, and state behavior into a focused renderer helper
- keeps clickable blocked chips reachable so guarded actions can explain blockers
- refines accessibility semantics without adding runtime, IPC, or package changes

## Verification

- git status --short --branch
- git diff --check
- npm --workspace apps/desktop run test -- composerCommands
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build
- renderer isolation grep in apps/desktop/src
- accessibility/keyboard smoke for ready and blocked chips

## Review Focus

- clickable blocked chips do not use aria-disabled=true
- data-command-state remains ready or blocked as expected
- helper tests cover labels, titles, and gate state

## Rollback

Revert before localized keyboard smoke if chip semantics need another pass.
```

Owners: Desktop UX + QA.

## PR 12: `codex/stack-merge-readiness`

Title:

```text
Add stack merge readiness packet
```

Body:

```markdown
## Summary

- adds the merge readiness packet for the accepted beta-hardening stack
- records verification, rollback routes, release blockers, and owner responsibilities
- keeps code, runtime contracts, UI copy, localization dictionaries, package metadata, and installer artifacts untouched

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check

## Review Focus

- final merge gate list is complete
- rollback boundaries are explicit for runtime, desktop UI, command chips, and release docs
- GitHub auth/permission blocker is visible and not treated as solved

## Rollback

Revert this docs-only PR if the readiness packet needs to be rewritten.
```

Owners: HQ + Release + QA.

## PR 13: `codex/native-chip-keyboard-smoke`

Title:

```text
Add localized command chip keyboard smoke
```

Body:

```markdown
## Summary

- adds initial-locale resolution coverage for renderer smoke
- verifies command chips across en, ru, es, and pt-BR in built-renderer browser fallback mode
- records the PR-opening handoff packet and the GitHub collaborator permission blocker

## Verification

- git status --short --branch
- git diff --check
- npm --workspace apps/desktop run test -- i18n
- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- npm --workspace apps/desktop run build
- renderer isolation grep in apps/desktop/src
- built-renderer Chrome smoke across en, ru, es, and pt-BR at 1240x760 and 720x760

## Review Focus

- html lang follows the resolved locale
- localized chip labels, titles, aria labels, focus order, Enter/Space activation, and bounds are verified
- browser-fallback smoke is not presented as packaged Electron shell coverage
- PR creation remains blocked until collaborator auth is available

## Rollback

Revert this PR if localized chip smoke or initial locale resolution needs to be
removed. Do not refresh installer artifacts from this PR.
```

Owners: Desktop UX + QA.

## PR 14: `codex/sequential-pr-plan`

Title:

```text
Add sequential PR split plan
```

Body:

```markdown
## Summary

- converts the aggregate review PR recommendation into a sequential PR merge plan
- lists exact head branches, owner responsibilities, compare URLs, gates, and rollback boundaries
- records that the aggregate PR should remain review-only and sequential PRs are the safer merge path

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check

## Review Focus

- PR order preserves runtime and UI dependencies
- one-at-a-time and stacked-review strategies are both documented
- package rebuild criteria, i18n expectations, renderer isolation grep, artifact hygiene, and public beta blockers remain explicit

## Rollback

Revert this docs-only PR if the sequential plan needs to be replaced. Merge it
after the code/runtime/UI branches it documents.
```

Owners: HQ + Release + QA.

## Optional Tail PR: `codex/sequential-pr-packets`

Title:

```text
Add sequential PR body packets
```

Body:

```markdown
## Summary

- adds ready-to-copy title/body/checklist packets for the sequential PR queue
- links the packets from the existing stacked PR plan and PR-opening handoff docs
- keeps code, runtime contracts, UI copy, localization dictionaries, package metadata, and installer artifacts untouched

## Verification

- git status --short --branch
- git diff --check
- npm run i18n:check

## Review Focus

- packet wording does not imply PRs are already open
- code PR gates, runtime ruff, renderer isolation grep, i18n 261/4, artifact hygiene, and browser-fallback smoke caveat remain explicit
- final docs tail merges after the branches it describes, or is folded into the final sequential-plan PR

## Rollback

Revert this docs-only PR if the packet wording needs to be rewritten. It has no
runtime, renderer, package, or localization dictionary impact.
```

Owners: HQ + Release + QA.
