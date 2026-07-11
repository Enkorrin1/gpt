# Beta Improvement Plan

This plan turns the current Autopilot MVP into a beta-ready desktop coding product.
The goal is to improve reliability, trust, and release quality without mixing unrelated
local changes or broad refactors.

## Current Baseline

- `main` is aligned with `origin/main` at `59f7e5a Implement AI Developer Desktop autopilot MVP`.
- The known local package change pins Electron to `42.5.1` in `apps/desktop/package.json`
  and `package-lock.json`.
- Local generated folders such as `.gradle-logiclike/`, `LogicLike_mobile_build/`, and
  `tmp-logiclike/` are unrelated to this product and must not be merged into product work.
- Core gates expected before merge or release:
  - `npm run i18n:check`
  - `npm run typecheck`
  - `npm run test`
  - `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
  - `npm run agent:evals`
  - `npm audit --audit-level=moderate`
  - `npm run package` for release-facing changes

## Phase 0: Clean Base

Goal: make every later change reviewable and prevent unrelated local artifacts from entering commits.

Deliverables:

- Keep the Electron exact-version pin isolated and intentional.
- Ignore local generated artifact folders.
- Do not delete generated folders unless the user explicitly asks.
- Keep each feature branch/slice small enough to merge independently.

Acceptance criteria:

- `git status` shows only intentional product changes.
- Unrelated generated folders are ignored or explicitly left outside staging.
- No destructive file or Git operation is performed without explicit user approval.

## Phase 1: Beta Safety Blockers

Goal: close the highest-risk gaps before expanding product scope.

Deliverables:

- Block `Commit & Push` from `main`, `master`, or the detected default branch unless the user
  first creates or switches to a task branch.
- Fix Russian commit/push chat command recognition with real UTF-8 Cyrillic strings:
  `коммит и пуш`, `закоммить и запушить`, and related phrasing.
- Remove production leakage from mock/demo data. Demo content must be isolated to preview or
  empty-demo states and must not replace real repository/task/diff data.
- Expand CI/release gates to include desktop tests, agent evals, and `npm audit`.

Acceptance criteria:

- Default-branch push protection has unit coverage.
- Russian chat command recognition has unit coverage.
- A fresh repository view shows honest empty/error states rather than fake `acme/webapp` data.
- All locale keys remain covered in `ru`, `en`, `es`, and `pt-BR`.

## Phase 2: Codex-Style Autopilot

Goal: make Autopilot capable of continuing useful work after test failures while staying observable.

Deliverables:

- Add a resumable or multi-step Autopilot loop after failed tests.
- Emit explicit runtime statuses such as `tests_failed`, `retrying`, `needs_user_action`, and
  `blocked` where useful.
- Split chat actions into clear commands: `run tests`, `commit`, `push`, `create PR`, and
  `commit and push`.
- Preserve provider-specific logic behind adapters.

Acceptance criteria:

- Python tests and agent evals cover: Autopilot writes a file, tests fail, the runtime reports
  a continuation path instead of silently ending as successful.
- Event payloads make the next action clear to the desktop UI.
- Destructive operations remain behind explicit approval.

## Phase 3: Product UX Completion

Goal: make the app feel honest and usable for a new beta user.

Deliverables:

- First-run onboarding for repository selection, provider setup, GitHub auth, and Python diagnostics.
- Clear empty, loading, blocked, failed, and offline states.
- Persistent visible `Review` / `Autopilot` mode footprint.
- Command palette or structured command affordances for common workflow actions.
- Visual QA for the Autopilot flow in a running Electron window.

Acceptance criteria:

- A new user can reach the first real task run without reading docs.
- Every new UI string is localized in `ru`, `en`, `es`, and `pt-BR`.
- Visual QA confirms no overlapping text or fake data in the main cockpit.

## Phase 4: GitHub And Release

Goal: make the local coding loop publishable as a reliable GitHub draft PR and installer.

Deliverables:

- Harden branch, commit, push, draft PR, checks, and conflict recovery states.
- Improve recoverable errors for missing auth, unsupported remote, dirty worktree, failed push,
  checks failure, and merge conflicts.
- Add release metadata: package description, author, product icon, and clear artifact naming.
- Document Windows installer handoff, macOS DMG status, signing, and notarization.

Acceptance criteria:

- Windows packaging succeeds without default Electron metadata warnings where possible.
- macOS packaging requirements are documented even when signing/notarization are not yet complete.
- Draft PR body includes summary, verification, run ID, and model.

## Phase 5: Security And Trust

Goal: make beta behavior safe enough for real local repositories.

Deliverables:

- Approval policy for deletion, force push, rebase, remote changes, credential changes, and writes
  outside the selected repository.
- Secret redaction for logs and structured event payloads.
- Prompt-injection evals for repository and retrieved text.
- IPC/security audit for renderer isolation and preload allowlists.

Acceptance criteria:

- No real secrets are stored in source files or exposed to the renderer.
- Renderer remains isolated from Node APIs.
- High-risk operations require explicit user approval and have tests or eval coverage.

## Merge Order

1. QA and CI/checklist changes.
2. Release metadata and docs.
3. UX branch guards, command parsing, and mock-data isolation.
4. Runtime resumable Autopilot loop and event contract changes.
5. Packaging/signing polish.

This order keeps low-risk infrastructure first and reserves runtime contract changes for after
the product gates are stronger.

## Operational Board

Last sync: 2026-07-06 00:15 Europe/Minsk.

Global status:

- Local `main` matches `origin/main` at `59f7e5a`.
- GitHub API reports 0 open PRs.
- `gh pr list` is still unavailable until `gh auth login` or `GH_TOKEN`.
- Phase 1 HQ slice is local and uncommitted: command parser, mock isolation, default-branch guard,
  minimal `blocked` task status, and a legacy SQLite CHECK-constraint migration.
- Release R3 slice is also local and uncommitted: package metadata, icon config/assets,
  expanded release docs, expanded CI gates, and manual packaging workflow.
- Fresh final gate set is green locally on 2026-07-06: i18n 231 keys across 4 locales,
  typecheck, Vitest 21 tests, pytest 10 tests, agent evals 6 cases, npm audit 0,
  `git diff --check` with CRLF warnings only, and Windows `npm run package`.
- Windows installer exists locally:
  `apps/desktop/dist-installers/AI Developer Desktop Setup 0.1.0.exe`.
- Latest installer SHA256 after the 2026-07-06 package gate:
  `CC49BF39F8670CCC81DC9991B41CFE334CFB62EC4F986EB955D1DFEC4CE67F61`.
- The active limitation is coordination, not verification: old agent worktrees produced useful
  reports/patches, while newer sub-agent workers failed with platform `403 Forbidden`.

Wave 2 assignments:

- Runtime Agent A3: durable resumable runtime state. Define how `task.status=blocked`,
  `needs_user_action`, and resume tokens flow from Python runtime events to desktop persistence.
  Do not touch renderer UI.
- Desktop UX Agent U3: visual QA of the current cockpit states: no selected repo, empty diff,
  default-branch `Commit & Push` disabled, and running/blocked statusbar counts.
- Release Agent R3: prepare the release slice after Phase 1 merge: package metadata, icon assets,
  `docs/RELEASE.md`, and manual packaging workflow. Keep Electron pinned to exact `42.5.1`.
- QA/i18n/Security Agent Q3: accept the `blocked` status slice and identify any remaining
  locale or coverage gap before merge.

Agent thread status:

- Runtime thread reported A2 complete in its worktree: edit-proposal path policy, pytest/evals,
  and a cleanup artifact note. A3 durable resume state is still pending and must be integrated
  separately from the current HQ safety/release slice.
- Desktop UX thread reported U2 blocked by local dev-server/build environment before screenshot.
  Code-level acceptance is positive, but U3 visual QA still needs a real Electron/renderer run.
- Release thread reported R3 patch order and blockers. HQ implemented the equivalent release
  slice locally in the main checkout and verified Windows packaging.
- QA thread accepted the `blocked` status slice after the legacy SQLite migration. Remaining
  QA gate is runtime event-to-task-status mapping when A3 lands.

Wave 3 sub-agents:

- Runtime worker `Noether` (`019f33ff-addc-7be2-8d90-8ed45dd5e645`): failed with
  platform `403 Forbidden`; A3 remains pending.
- UX QA worker `Hegel` (`019f3400-12ab-7be2-8233-e16993f0823c`): failed with
  platform `403 Forbidden`; U3 remains pending.
- Release worker `Gauss` (`019f3400-26cd-7f62-83fa-40ec7537951f`): failed with
  platform `403 Forbidden`; HQ completed the R3 release slice locally instead.
- QA explorer `Schrodinger` (`019f3400-3bc6-7ba3-98f3-f78ec787232f`): failed with
  platform `403 Forbidden`; Q3 remains pending.

HQ fallback results:

- R3 release slice completed locally: package metadata, placeholder icon assets, manual packaging
  workflow, expanded CI gates, and `docs/RELEASE.md`.
- `npm run package` succeeded on Windows and produced
  `apps/desktop/dist-installers/AI Developer Desktop Setup 0.1.0.exe`.
- Normal generated installer output remains outside `git status`; only icon assets under
  `apps/desktop/build/` are source-controlled release assets.

Wave 4 assignments:

- Runtime Agent A4: finish durable resume integration plan before code lands in main. Own the
  event payload shape for blocked/resumable runtime outcomes, map which events should persist
  `task.status=blocked`, and keep UI out of scope. Expected output: exact files to integrate
  from the runtime worktree, event schema, pytest/eval names, and merge risks.
- Desktop UX Agent U4: run a real visual smoke on the current main checkout if possible. Verify
  no selected repo, empty diff, default-branch guard, and running/blocked statusbar counts.
  Expected output: screenshot path or exact launch blocker, plus any beta-blocking UI findings.
- GitHub & Release Agent R4: do not touch UX/runtime. Review the local release slice for beta
  handoff readiness: icon quality, artifact naming, signing/notarization blockers, and manual
  workflow expectations. Expected output: release acceptance checklist and any packaging risk.
- QA/i18n/Security Agent Q4: prepare final merge acceptance. Own the checklist for locale
  encoding, IPC/preload safety, default-branch protection, blocked migration, and full gate run.
  Expected output: P0/P1/P2 list and the exact gate set required immediately before merge.

Wave 4 parallelism:

- U4, R4, and Q4 can run in parallel because they are acceptance/review tracks with disjoint
  ownership.
- A4 can run in parallel as a design/implementation handoff, but runtime code should merge after
  the current HQ safety/release slice to avoid shared contract churn.
- HQ should avoid spawning more platform sub-agents until the `403 Forbidden` issue is resolved;
  use existing Codex agent threads or local fallback instead.

Wave 4 results:

- A4 Runtime returned a no-code handoff. Proposed mapping:
  `task.started -> running`, `task.status retrying/tests_failed -> running`,
  `task.status needs_user_action/blocked -> blocked`, `task.completed -> review`, and
  `task.failed -> failed` unless payload carries `status=blocked` or `canResume=true`.
- A4 says current `TaskStore.markTaskBlocked` plus SQLite migration is sufficient once Electron
  main maps blocked/resumable runtime events into it.
- U4 UX is still running in the UX worktree. It reported one possible statusbar-count issue in
  that worktree, but HQ main already has data-driven `runningTaskCount` and `blockedTaskCount`.
  Wait for screenshot/final before accepting visual smoke.
- R4 Release accepted Windows internal handoff as acceptable for trusted testers with unsigned
  build warning. Public beta remains blocked by Windows signing and macOS signing/notarization.
- Q4 QA accepted the HQ main slice for merge, with runtime event-to-task-status mapping as the
  exact next QA gate. Its local worktree is stale and should not be used as source of truth for
  the 231-key blocked slice.

Wave 5 assignments:

- Runtime Agent A5: implement or prepare the minimal runtime event contract in its worktree:
  add `task.status` event support, blocked/resumable payload metadata, pytest/evals for failed
  tests and policy block, and update `packages/shared/src/events.ts` only as needed. No UI or
  release files.
- Desktop Integration D5: after A5 is reviewed, add a narrow Electron-main mapping from runtime
  `task.status=blocked` and resumable `task.failed` payloads to `TaskStore.markTaskBlocked`.
  This is HQ/local fallback unless delegated; keep it out of renderer UI.
- Desktop UX U5: finish U4 visual smoke and produce screenshot paths for no-repo, empty diff,
  default-branch guard, and statusbar counts. Do not make more UI code changes unless the
  screenshot reveals a beta-blocking regression in main.
- Release R5: add release handoff polish as docs/checklist only: checksum command, unsigned
  installer warning, tester first-run notes. Do not touch packaging config unless HQ asks.
- QA Q5: after A5/D5, run acceptance specifically for blocked event mapping: one runtime blocked
  condition must persist task status as `blocked`, not `failed`.

Wave 5 merge order:

1. Finish and review the current HQ safety/release slice.
2. Complete U5 visual smoke or document blocker.
3. Merge/commit the current HQ slice only after user approval for Git operations.
4. Port A5 runtime event contract.
5. Add D5 Electron-main persistence mapping and Q5 acceptance.

Wave 5 status:

- A5 Runtime completed in the runtime worktree. It added optional nested `resume` metadata for
  `task.status` and terminal blocked `task.failed` payloads, with statuses `retrying`,
  `tests_failed`, `needs_user_action`, and `blocked`.
- A5 verification in its worktree: pytest 19 passed, agent evals 9 passed, ruff passed, and
  i18n passed. TypeScript contract validation still must run in main after port because that
  worktree has dependency/tooling drift.
- U5 UX is waiting on an approval in its worktree. HQ instructed it to stop waiting and return
  either screenshot paths or an exact visual QA blocker. Main checkout already has data-driven
  statusbar counts, so stale worktree hardcoded counts are not a main blocker.
- R5 Release handoff checklist was accepted and folded into `docs/RELEASE.md`: SHA256 command,
  unsigned Windows installer warning, and first-run tester steps.
- Q5 QA acknowledged the next high-signal test: a blocked/resumable runtime condition must persist
  task status as `blocked`, not `failed` or `review`, after A5/D5 land.

Wave 6 pending assignments:

- A6 Runtime: completed. Porting order is:
  1) event redaction + test harness,
  2) retry/status events,
  3) edit proposal path policy,
  4) resumable metadata.
  Main conflict point is `packages/shared/src/events.ts`, where the HQ slice already adds
  `TaskRecordStatus=blocked`; runtime port must preserve that while adding `task.status` and
  optional status payload types.
- D6 Desktop Integration: implement the narrow Electron main mapping after the current HQ slice:
  `task.status=blocked` and resumable `task.failed` should call `TaskStore.markTaskBlocked`.
- U6 UX: HQ fallback completed a Browser smoke against the built renderer with a desktop bridge
  stub. Evidence screenshots were saved outside the repo:
  `C:\Users\egorc\AppData\Local\Temp\ai-dev-desktop-smoke\empty-state.png` and
  `C:\Users\egorc\AppData\Local\Temp\ai-dev-desktop-smoke\default-branch-guard.png`.
  The UX thread remains stuck on approval and is no longer the source of truth for this gate.
- R6 Release: no new package config work. Next release task is generating a checksum for the
  actual installer immediately before internal handoff.
- Q6 QA: after D6, run the blocked-mapping test and the normal full gate set.

Wave 6 HQ fallback visual smoke:

- Browser path succeeded through a temporary harness outside the repository, using the existing
  built renderer bundle and a preload-style `window.desktop` stub.
- Empty/no-repo state: page was not blank, console had no errors, no fake `acme/webapp`, honest
  "Select a repository", "No branch", no projects, empty diff with 0 files, and statusbar
  `0 Running / 0 Blocked`.
- Default-branch state: after activating the project, top repo/branch showed `GPT` / `main`, no
  fake `acme/webapp`, `Task branch required` and `Create branch` were visible, `Commit & Push`
  was disabled, and statusbar counts were data-driven as `1 Running / 1 Blocked`.
- Remaining limitation: this was renderer smoke with a desktop bridge stub, not a full Electron
  OS-window smoke. It is sufficient for current UI acceptance but not a substitute for manual
  packaged-app QA before public beta.

Wave 7 assignments:

- HQ Merge Prep: do not stage yet. Prepare final diff review and run the full gate set when the
  user asks for Git operations.
- Runtime Port: keep A1-A6 worktree changes parked until the HQ safety/release slice is committed
  or explicitly approved for integration.
- Desktop Integration D7: after runtime port, implement D6 mapping rules:
  `task.status` with `blocked`/`needs_user_action`, or `task.failed` with `status=blocked`,
  `canResume=true`, or `resume`, must persist `blocked`; `retrying` and retryable
  `tests_failed` remain running.
- Release R7: for internal handoff, pair the installer with SHA256
  `CC49BF39F8670CCC81DC9991B41CFE334CFB62EC4F986EB955D1DFEC4CE67F61`.
- QA Q7: final merge gate remains i18n, typecheck, Vitest, pytest, agent evals, audit, package,
  plus `git diff --check` and no unrelated staged files.

Wave 7 results:

- Runtime confirmed standby. A1-A6 runtime work must stay parked until the current HQ
  safety/release slice is committed or explicitly approved for integration. Highest-risk future
  merge point remains `packages/shared/src/events.ts`: add the `task.status` event contract and
  resumable payload types without regressing the existing `TaskRecordStatus=blocked` slice.
- UX remains stuck in its stale worktree waiting for approval. HQ visual smoke is the source of
  truth for current UI acceptance; do not port stale UX worktree changes into main.
- Release confirmed internal Windows handoff readiness with unsigned-build warning and checksum.
  Public beta remains blocked by Windows signing, macOS signing/notarization, and placeholder icon
  quality.
- QA confirmed current HQ safety/release slice has no known P0/P1 blockers. P2 follow-ups are
  native-language review for ru/es/pt-BR, future main-process error-code/i18n mapping, and
  automating visual smoke evidence.
- HQ reran final gates on 2026-07-06 before any Git operations: i18n, typecheck, Vitest, pytest,
  agent evals, npm audit, `git diff --check`, and Windows package all passed.

Wave 8 assignments:

- Runtime A8: standby only. When HQ explicitly opens the runtime integration slice, start with the
  A6 port chunk "event redaction + test harness"; do not touch renderer/release files and do not
  land runtime code before the current HQ slice is committed.
- Desktop UX U8: no new code. If the U4 thread unblocks, return status-only acceptance or screenshot
  paths only. Main already has data-driven running/blocked counts and HQ visual smoke evidence.
- Release R8: no new package/workflow config. Use the current installer checksum for any internal
  handoff note and keep public-beta blockers visible: signing/notarization and final icon quality.
- QA Q8: after user approval for Git operations, verify staged files contain only the current HQ
  safety/release slice and rerun the short final status check. Keep runtime blocked-event mapping as
  the first next-slice gate, not a blocker for this slice.

Wave 8 confirmations:

- Runtime confirmed A1-A6 remain parked and A6 chunk 1 is the next runtime port step.
- Release confirmed the current checksum can be used for internal Windows handoff with the
  unsigned-build warning.
- QA confirmed the current slice gates are accepted and staging guard is the only remaining action
  after explicit user approval for Git operations.

Wave 9 staging plan:

- HQ must not stage, commit, push, or create a PR until the user explicitly asks for Git
  operations.
- Future staging allowlist for the current HQ safety/release slice:
  `.github/workflows/ci.yml`, `.gitignore`, `apps/desktop/electron/github.test.ts`,
  `apps/desktop/electron/main.ts`, `apps/desktop/electron/taskStore.ts`,
  `apps/desktop/electron/taskStore.test.ts`, `apps/desktop/package.json`,
  `apps/desktop/src/App.tsx`, `apps/desktop/src/automationCommands.ts`,
  `apps/desktop/src/automationCommands.test.ts`, locale JSON files,
  `apps/desktop/src/styles.css`, `apps/desktop/src/types.ts`, icon assets under
  `apps/desktop/build/`, `docs/BETA_IMPROVEMENT_PLAN.md`, `docs/RELEASE.md`,
  `docs/TASKS.md`, `package-lock.json`, and `packages/shared/src/events.ts`.
- Future staging denylist: unrelated local/generated folders, stale UX worktree changes, parked
  runtime A1-A6 worktree changes, installer output under `apps/desktop/dist-installers/`, and any
  local temp smoke harness files.
- Wave 9 assignments:
  - Runtime A9: produce a no-code port checklist for A6 chunk 1 only, including exact files, test
    commands, and how it avoids `TaskRecordStatus=blocked` contract regression.
  - UX U9: no new work while its thread is stuck; HQ visual smoke remains accepted evidence.
  - Release R9: keep internal handoff package status-only; do not change config or docs unless the
    checksum changes after another package run.
  - QA Q9: prepare a staging acceptance checklist against the allowlist/denylist above and call out
    any file that needs to be split into a separate commit.

Wave 9 confirmations:

- Runtime A9 returned the A6 chunk 1 port checklist. Files for the first runtime slice:
  `agent/ai_dev_agent/events.py`, only the `emit_jsonl` redaction part of
  `agent/ai_dev_agent/runtime.py`, `agent/tests/conftest.py`, `agent/tests/test_events.py`, and
  only the JSONL/direct-event redaction test from `agent/tests/test_runtime.py`. Gates:
  targeted pytest for events/runtime, `python -m ruff check agent`, optional full pytest and evals.
  This chunk must not include `task.status`, resumable metadata, or `TaskRecordStatus` changes.
- Release R9 confirmed release files need no more work before staging, installer output under
  `apps/desktop/dist-installers/` must not be staged, and SHA256 must be regenerated after every
  new `npm run package`.
- QA Q9 confirmed no split is required if staged files exactly match the HQ safety/release slice.
  After staging, run `git status --short`, `git diff --cached --check`,
  `git diff --cached --stat`, i18n, typecheck, Vitest, pytest, agent evals, and npm audit.

Wave 10 preparation:

- Current unstaged diff size before Git operations: 17 modified files, 326 insertions, 97 deletions,
  plus new icon assets, focused tests, command parser, and this beta plan.
- GitHub remains unchanged: only remote `main` at `59f7e5a`, no open PRs.
- Wave 10 assignments:
  - Runtime A10: prepare a no-code preflight for A6 chunk 2, retry/status events, but do not port it
    yet. Identify dependencies on chunk 1 and the exact shared TypeScript contract touch points.
  - Release R10: draft a PR/release packet in text only: title, summary bullets, verification list,
    installer checksum note, and public-beta blockers.
  - QA Q10: review the current diff grouping from the 17-file stat and confirm whether the current
    HQ safety/release slice should stay one commit or be split before staging.
  - UX U10: no new thread work while U4 is stuck. UX acceptance remains the HQ visual smoke evidence;
    future UX work should be a fresh branch after current slice lands.

Wave 10 confirmations:

- Runtime A10 confirmed A6 chunk 2 should land after chunk 1. Expected files:
  `agent/ai_dev_agent/events.py`, `agent/ai_dev_agent/runtime.py`,
  `agent/tests/test_runtime.py`, `evals/agent/golden_cases.json`,
  `scripts/run_agent_evals.py`, and `packages/shared/src/events.ts`. Shared contract work:
  add `task.status`, `agentEventTypes` entry, and `AgentProgressStatus` values while preserving
  main's existing `TaskRecordStatus=blocked`. Risk: medium due shared event contract.
- Release R10 drafted the future PR packet. Proposed title: "Prepare beta safety gates and internal
  release handoff". Verification list: i18n, typecheck, test, pytest, agent evals, npm audit, and
  package. Checksum note remains
  `CC49BF39F8670CCC81DC9991B41CFE334CFB62EC4F986EB955D1DFEC4CE67F61`, regenerated after any new
  package run.
- QA Q10 confirmed one commit is acceptable if staged files exactly match the HQ safety/release
  slice. Optional split groups, only if wanted for ownership clarity: docs/CI/release,
  desktop safety guards, blocked-status slice, and assets/packaging.

Wave 2 gates before merge:

- No unrelated local/generated folders in staging.
- All UI strings covered in `ru`, `en`, `es`, and `pt-BR`.
- Default-branch push protection verified in both UI readiness and Electron main guard.
- Runtime path/resume changes covered by pytest and agent evals.
- Release changes must run `npm run package` or explicitly document the environment blocker.
- CI expansion must include `npm run test`, `npm run agent:evals`, and
  `npm audit --audit-level=moderate` before beta release.

Phase 1 integration checklist:

1. Review the local HQ slice as one safety branch:
   - `.gitignore`
   - `apps/desktop/src/automationCommands.ts`
   - `apps/desktop/src/automationCommands.test.ts`
   - `apps/desktop/src/App.tsx`
   - `apps/desktop/electron/main.ts`
   - `apps/desktop/electron/github.test.ts`
   - `packages/shared/src/events.ts`
   - `apps/desktop/src/types.ts`
   - `apps/desktop/electron/taskStore.ts`
   - `apps/desktop/electron/taskStore.test.ts`
   - locale JSON files
   - `docs/BETA_IMPROVEMENT_PLAN.md`
   - `docs/TASKS.md`
2. Keep `apps/desktop/package.json` and `package-lock.json` Electron pin as a separate
   package-maintenance item unless Release R3 intentionally absorbs it.
3. Do not include unrelated generated folders in staging.
4. Run the full gate set immediately before any commit or PR:
   - `npm run i18n:check`
   - `npm run typecheck`
   - `npm run test`
   - `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
   - `npm run agent:evals`
   - `npm audit --audit-level=moderate`
5. Only run `npm run package` for release-facing changes or before a beta installer handoff.

Current merge recommendation:

1. Review and commit the local HQ safety + release slice as one beta-hardening branch only if the
   user asks for Git operations.
2. Keep runtime A1/A2/A3 worktree changes out of this first merge unless they are explicitly
   reviewed and ported into main.
3. After the safety/release slice lands, integrate Runtime A4/A3 event mapping in a separate
   branch with pytest/evals plus desktop persistence tests.
4. Do a final real visual smoke before beta handoff, because U2/U3 did not produce a screenshot.

## Wave 18: Structured Chat Commands

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`

Scope:

- Add a typed renderer command router for explicit composer commands:
  `run tests`, `commit`, `push`, `create PR`, and `commit and push`.
- Replace mojibake Russian command matching with real UTF-8 strings such as
  `запусти тесты`, `коммит`, `пуш`, `создай PR`, and `коммит и пуш`.
- Route commands only through existing desktop actions and preload IPC.
- Keep existing gates intact: commit draft/review gate, task branch/default-branch guard,
  PR readiness/auth blockers, and active-run guard.
- Do not add runtime schema changes or new packaging work in this slice.

Agent assignments:

- Runtime A18: validate that `run tests` uses existing `agent:start` with `runTests=true` and
  that no Python runtime schema changes are required.
- Desktop UX U18: verify command failures surface as recoverable blocked states instead of fake
  successful actions.
- Release R18: confirm no installer or packaging rebuild is required for this renderer/parser
  slice.
- QA Q18: require parser coverage for English/Russian commands and negative tests for normal task
  prompts.

Merge gates:

- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`

## Wave 19: Composer Command Affordances

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`
10. `codex/command-affordance-chips`

Scope:

- Make structured composer commands discoverable with compact action chips:
  run tests, commit, push, create PR, and commit & push.
- Route every chip through the existing renderer command dispatcher only.
- Keep the chips visually honest: blocked actions look muted, but clicking them still surfaces
  the existing localized blocker message.
- Preserve existing safety gates: active-run guard, commit draft/review gate, dirty-tree guard,
  default-branch/task-branch guard, GitHub auth/readiness guard, and preload IPC boundary.
- Add no runtime schema, packaging, installer, or GitHub auth changes in this slice.

Agent assignments:

- Runtime A19: confirm no runtime contract change is needed and `run tests` still uses the
  existing desktop run path with `runTests=true`.
- Desktop UX U19: review composer density, wrapping, labels, and disabled/blocked affordances
  across the main locales.
- Release R19: confirm this renderer/localization slice does not require package rebuild or
  installer checksum refresh.
- QA Q19: verify i18n completeness, negative guard behavior, renderer Node API isolation, and
  full gate pass before merge.

Merge gates:

- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`
- `git diff --check`
- Renderer isolation grep for direct Node/Electron APIs in `apps/desktop/src`

## Wave 20: Command Chip State Model

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`
10. `codex/command-affordance-chips`
11. `codex/command-chip-state-model`

Scope:

- Close the Wave 19 accessibility caveat for clickable blocked composer chips.
- Keep blocked chips visually muted and clickable so the guarded dispatcher can surface blocker
  messages, but do not mark them with `aria-disabled=true`.
- Move chip gate, label, and title state into a small renderer helper with focused Vitest
  coverage.
- Preserve existing command execution boundaries: chips still call `runAutomationCommand`, and
  `runAutomationCommand` still owns the action-level guards.
- Add no UI copy, runtime schema, IPC, packaging, installer, or GitHub auth changes.

Agent assignments:

- Runtime A20: confirm this is still no-runtime/no-schema/no-IPC work and that tests do not add
  runtime coupling.
- Desktop UX U20: verify the updated accessibility semantics, keyboard reachability, and dense
  composer visual state.
- Release R20: confirm no package rebuild, installer checksum refresh, or release workflow change
  is needed.
- QA Q20: require helper unit coverage, full gate pass, and renderer isolation grep before merge.

Merge gates:

- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`
- `git diff --check`
- Renderer isolation grep for direct Node/Electron APIs in `apps/desktop/src`

## Wave 21: Stack Merge Readiness

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`
10. `codex/command-affordance-chips`
11. `codex/command-chip-state-model`
12. `codex/stack-merge-readiness`

Scope:

- Create a docs-only stack merge packet for the accepted beta-hardening branch
  stack.
- Freeze the intended merge order, PR summary, verification list, rollback
  routes, public-beta blockers, and owner responsibilities.
- Keep code, UI copy, localization dictionaries, runtime contracts, package
  metadata, and installer artifacts untouched in this slice.
- Treat `gh pr list` as blocked until GitHub CLI auth is configured; public
  GitHub repository view remains the fallback signal for open PR visibility.

Agent assignments:

- Runtime A21: validate that the PR packet names the runtime contract gates
  correctly: redaction harness, retry/status events, path policy, resumable
  continuation metadata, pytest, and agent evals.
- Desktop UX U21: confirm the UI acceptance language covers blocked/resumable
  runs, guarded continuation, structured commands, composer chips, and the
  Wave 20 chip state semantics.
- Release R21: own PR-opening readiness, package rebuild criteria, release
  blocker wording, and whether the stack should be merged as one reviewed PR or
  sequential branch merges.
- QA Q21: confirm the final merge gate list, renderer isolation grep, i18n
  expectation, and no-P0/P1 blocker status before the stack enters PR review.

Merge gates:

- `git diff --check` for this docs-only slice.
- Full gate set on the final PR/merge branch:
  `git status --short`, `npm run i18n:check`, `npm run typecheck`,
  `npm run test`, `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`,
  `npm run agent:evals`, `npm audit --audit-level=moderate`, `git diff --check`,
  and renderer isolation grep.
- `npm run package` only for release-facing package/installer/icon changes or
  the final beta installer handoff.

Primary output:

- `docs/STACK_MERGE_READINESS.md`

## Wave 22: Native-Language Command Chip Keyboard Smoke

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`
10. `codex/command-affordance-chips`
11. `codex/command-chip-state-model`
12. `codex/stack-merge-readiness`
13. `codex/native-chip-keyboard-smoke`

Scope:

- Close the Wave 21 UX/QA follow-up for native-language keyboard smoke across
  `ru`, `en`, `es`, and `pt-BR`.
- Add a small initial-locale helper so browser smoke can load each locale through
  stored user preference without adding new UI strings.
- Verify command chips remain keyboard-focusable, localized, and inside the
  composer at desktop and narrower widths.
- Keep runtime contracts, IPC paths, package metadata, installer artifacts, and
  GitHub auth untouched.

Agent assignments:

- Runtime A22: confirm this remains no-runtime/no-schema work and that keyboard
  activation still routes through existing guarded desktop actions.
- Desktop UX U22: review the keyboard smoke criteria: focus order, visible
  focus, Enter/Space activation, localized accessible names, and overflow.
- Release R22: confirm no package rebuild, installer checksum refresh, or
  release artifact change is required.
- QA Q22: validate i18n coverage, renderer isolation, full gates, and browser
  smoke evidence before merge.

Merge gates:

- `npm --workspace apps/desktop run test -- i18n`
- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`
- `git diff --check`
- Renderer isolation grep for direct Node/Electron APIs in `apps/desktop/src`
- Built-renderer Chrome smoke across `ru/en/es/pt-BR` at `1240x760` and a
  narrower viewport.

Wave 22 evidence:

- Initial locale now resolves from stored user preference first, then browser
  languages, with English fallback.
- `document.documentElement.lang` follows the resolved locale.
- Focused Vitest coverage verifies locale normalization, stored preference,
  blocked storage fallback, and unsupported-locale fallback.
- Built-renderer Chrome smoke passed for `en`, `ru`, `es`, and `pt-BR` at
  `1240x760` and `720x760`.
- Smoke checked 5 command chips per locale, localized group labels, non-empty
  `title`/`aria-label`, matching `title` and `aria-label`, `ready`/`blocked`
  state markers, keyboard focus, Enter/Space activation, layout bounds, and no
  console errors.
- Additional Tab-order smoke reached all five chips in stable order for every
  locale and viewport.
- Smoke ran against the built renderer in browser fallback mode; Electron shell,
  native menu, and packaged-app behavior remain covered by the broader release
  gates rather than this specific keyboard pass.

## Wave 23: Draft PR Opening Handoff

Last sync: 2026-07-11 Europe/Minsk.

Current stack:

1. `codex/beta-safety-release`
2. `codex/runtime-redaction-harness`
3. `codex/runtime-status-events`
4. `codex/runtime-path-policy`
5. `codex/runtime-resume-contract`
6. `codex/desktop-blocked-mapping`
7. `codex/renderer-blocked-resume`
8. `codex/blocked-run-continue`
9. `codex/structured-chat-commands`
10. `codex/command-affordance-chips`
11. `codex/command-chip-state-model`
12. `codex/stack-merge-readiness`
13. `codex/native-chip-keyboard-smoke`

Scope:

- Attempt to open the accepted beta-hardening stack as a draft PR from
  `codex/native-chip-keyboard-smoke` into `main`.
- Preserve the aggregate draft PR body, merge order, release blockers, and
  verification list in a local handoff packet.
- Record the exact GitHub blocker instead of silently treating PR creation as
  complete.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Status:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` remains blocked until `gh auth login` or `GH_TOKEN`.
- Code/smoke head before the PR handoff packet is `2434a25`.
- Current PR head also includes the docs-only PR-opening handoff packet; use
  `git log -1 --oneline` for the latest exact SHA before opening the PR.
- GitHub connector can read the repo but reports no collaborator/write
  permissions.
- Draft PR creation via connector was attempted and GitHub returned
  `422 must be a collaborator`.

Agent assignments:

- Runtime A23: review the PR body after opening or manual handoff. Confirm the
  runtime section preserves redaction, retry/status events, path policy, flat
  continuation metadata, pytest, and agent evals.
- Desktop UX U23: review PR evidence for blocked/resumable display, guarded
  Continue, structured commands, command chips, chip state model, and Wave 22
  localized keyboard smoke.
- Release R23: choose final review strategy after auth is available: keep the
  aggregate draft PR for review or split into sequential branch PRs before
  merge.
- QA Q23: confirm the final PR gate list, renderer isolation grep, i18n status,
  unrelated-artifact exclusion, and no-P0/P1 blocker status.

Pre-PR gates run on `codex/native-chip-keyboard-smoke`:

- `git status --short --branch`
- `git diff --check`
- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`
- Renderer isolation grep in `apps/desktop/src`
- `npm --workspace apps/desktop run build`

Primary output:

- `docs/PR_OPENING_PACKET.md`

## Wave 24: Sequential PR Split Plan

Last sync: 2026-07-11 Europe/Minsk.

Scope:

- Convert Release R23's recommendation into an executable sequential PR plan.
- Treat aggregate PR as review-only and sequential PRs as the safer pre-merge
  path.
- Define exact head branches, intended base timing, owner review responsibilities,
  manual PR URLs, post-auth `gh` command shape, gates, and rollback boundaries.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector has read-only repo permissions and cannot create PRs.

Agent assignments:

- Runtime A24: validate runtime PR order and gates for redaction, status events,
  path policy, and resumable continuation metadata.
- Desktop UX U24: validate UI PR grouping and smoke evidence requirements for
  blocked/resume, Continue, structured commands, chips, chip state model, and
  localized keyboard smoke.
- Release R24: validate sequential strategy, package rebuild criteria, and
  whether final docs PRs merge last.
- QA Q24: validate gate policy, renderer isolation grep, i18n expectations,
  unrelated-artifact exclusion, and rollback coverage.

Wave 24 acceptance notes:

- Runtime accepted the runtime order: redaction harness, retry/status events,
  path policy, then resumable continuation contract.
- Desktop UX accepted the UI order from blocked/resume through localized keyboard
  smoke.
- Release requires final docs branches to merge last and recommends stacked PRs
  with each base set to the previous branch if opening the full stack before
  merge.
- QA requires the permission blocker, full gate set, strict renderer isolation
  grep, i18n 261/4 expectation, unrelated-artifact exclusion, browser-fallback
  smoke caveat, and rollback policy to remain explicit.
- Runtime PRs additionally require `python -m ruff check agent scripts/run_agent_evals.py`
  when the runtime/dev tooling is available.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/STACKED_PR_PLAN.md`

## Wave 25: Sequential PR Body Packets

Last sync: 2026-07-11 Europe/Minsk.

Scope:

- Add ready-to-copy PR titles, bodies, verification lists, review focus, and
  rollback notes for each branch in the sequential PR queue.
- Link the packet from the sequential PR plan, aggregate PR-opening handoff, and
  stack merge readiness packet.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector remains read-only and cannot create PRs.

Agent assignments:

- Runtime A25: validate packet wording for PRs 2-6: redaction harness,
  retry/status events, path policy, flat resumable continuation metadata, desktop
  blocked mapping after runtime contract, and runtime gates.
- Desktop UX U25: validate packet wording for PRs 7-11 and 13: blocked/resume,
  guarded Continue, structured commands, command chips, chip state model,
  localized keyboard smoke, accessibility, and renderer isolation.
- Release R25: validate PR title/body templates, sequential versus stacked
  wording, package rebuild/checksum criteria, public beta blockers, and final
  docs branch handling.
- QA Q25: validate gate blocks and safety caveats: permission blocker,
  no-unrelated-artifacts policy, i18n 261/4 across `ru/en/es/pt-BR`, renderer
  isolation grep, strict grep, browser-fallback smoke caveat, and rollback
  boundaries.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/SEQUENTIAL_PR_PACKETS.md`

## Wave 26: PR Merge Execution Board

Last sync: 2026-07-11 Europe/Minsk.

Scope:

- Add a live execution board for opening, reviewing, gating, approving,
  merging, and rolling back the sequential PR queue.
- Track each branch's PR status, PR URL, gate record, owners, preferred base,
  stacked-review base, and next action.
- Define stop rules for auth blockers, wrong bases, failing gates, schema drift,
  renderer isolation regressions, missing localization, unrelated artifacts, and
  browser-fallback smoke misuse.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector remains read-only and cannot create PRs.

Agent assignments:

- Runtime A26: validate runtime signoff tracking for PRs 2-6, dependency order,
  runtime gates, shared TypeScript escalation, flat continuation metadata, and
  the rule that later desktop PRs do not merge before the runtime contract.
- Desktop UX U26: validate UX signoff tracking and evidence for PRs 7-11 and
  13: blocked/resume UI, guarded Continue, structured commands, command chips,
  chip state accessibility, localized keyboard smoke, renderer isolation, and
  browser-fallback caveat.
- Release R26: validate PR opening state tracking, collaborator/auth blocker,
  one-at-a-time versus stacked-review handling, package rebuild/checksum
  criteria, final docs-tail handling, and public beta blockers.
- QA Q26: validate gate recording, signoffs, no-unrelated-artifacts policy, i18n
  261/4, renderer isolation grep/strict grep, docs-only gates, stop rules, and
  rollback control.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/PR_MERGE_EXECUTION_BOARD.md`

## Wave 27: GitHub PR Auth Runbook

Last sync: 2026-07-11 Europe/Minsk.

Scope:

- Add a safe collaborator-auth runbook for opening the sequential PR queue after
  GitHub auth or collaborator access is available.
- Document accepted unblock paths: signed-in GitHub web UI, local `gh auth
  login`, or connector collaborator access.
- Define no-secret handling for tokens, env files, auth output, screenshots,
  docs, PR bodies, and chat.
- Define local `gh` verification, pre-open scope checks, first PR smoke,
  web-UI fallback, board update flow, gates, package criteria, stop rules, and
  owner assignments.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector remains read-only and cannot create PRs.

Agent assignments:

- Runtime A27: validate runtime PR order and gates remain intact: pytest, agent
  evals, ruff, shared TypeScript escalation, flat continuation metadata, and no
  command-chip/runtime schema coupling.
- Desktop UX U27: validate UI PR order and evidence expectations remain intact:
  renderer isolation, localized UI evidence, command chip keyboard smoke, and
  browser-fallback-not-packaged-Electron caveat.
- Release R27: validate auth unblock paths, `gh` and web UI flow, no-secret
  handling, one-at-a-time versus stacked review guidance, board updates, package
  rebuild/checksum criteria, and public beta blockers.
- QA Q27: validate no-token storage, no-unrelated-artifacts checks, gate
  evidence before merge, i18n 261/4, renderer isolation/strict grep, docs-only
  gates, and stop rules.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/GITHUB_PR_AUTH_RUNBOOK.md`

## Wave 28: PR Review And CI Triage Runbook

Last sync: 2026-07-12 Europe/Minsk.

Scope:

- Add a review and CI triage runbook for sequential PRs after they are opened.
- Define how to classify auth failures, wrong bases, merge conflicts, failing
  checks, and review comments.
- Route failures to Runtime, Desktop UX, Release, or QA/i18n/Security owners.
- Preserve narrow fix policy: no broad refactors, no cross-lane changes, no
  generated installer updates outside release-owned PRs, and no destructive Git
  actions without explicit user or HQ command.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector remains read-only and cannot create PRs.

Agent assignments:

- Runtime A28: validate triage rules for runtime PR failures: pytest/evals/ruff,
  shared TypeScript escalation, flat continuation metadata, no command-chip or
  structured-chat runtime schema coupling, and no out-of-order runtime fixes.
- Desktop UX U28: validate UI/renderer triage rules: renderer isolation grep,
  strict grep, localized UI evidence, command chip keyboard smoke,
  accessibility/focus, browser-fallback caveat, and no raw renderer
  Node/Electron/shell/git access.
- Release R28: validate GitHub checks triage, retargeting, package or
  release-owned failures, checksum/package criteria, public beta blockers, and
  board updates.
- QA Q28: validate failing gate handling, review comment handling,
  no-unrelated-artifacts policy, no-secrets policy, i18n 261/4, renderer
  isolation/strict grep, docs-only gates, stop rules, and no destructive Git
  operations.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md`

## Wave 29: PR Opening Operator Queue

Last sync: 2026-07-12 Europe/Minsk.

Scope:

- Add the last-mile operator queue for opening the sequential PR stack after
  collaborator-authenticated GitHub access is available.
- Define the first PR smoke, one-at-a-time opening order, stacked-review bases,
  board update packet, stop rules, and owner handoffs.
- Keep code, runtime contracts, UI copy, localization dictionaries, package
  metadata, installer artifacts, checksums, and GitHub auth storage untouched.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- GitHub connector remains read-only and cannot create PRs.

Agent assignments:

- Runtime A29: be on-call for PRs 2-6 and PR 8 after PR URLs exist. Validate
  runtime order, pytest/evals/ruff evidence, shared TypeScript escalation, flat
  continuation metadata, and no command-chip/runtime schema coupling.
- Desktop UX U29: be on-call for PRs 6-11 and PR 13 after PR URLs exist.
  Validate renderer isolation/strict grep, localized UI evidence, command chip
  keyboard/a11y/focus evidence, and browser-fallback caveat.
- Release R29: own authenticated PR opening, first PR smoke, actual base/head
  correctness, board row updates, transient CI classification, package/checksum
  criteria, public beta blockers, and stopping if auth is still missing.
- QA Q29: own queue-wide stop rules, no-secret/no-artifact policy, gate evidence,
  review-state recording, i18n 261/4, renderer isolation, and no destructive Git
  actions.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/PR_OPENING_OPERATOR_QUEUE.md`

## Wave 30: PR 1 Beta Safety Launch Packet

Last sync: 2026-07-12 Europe/Minsk.

Scope:

- Add a first-PR launch packet for `codex/beta-safety-release` into `main`.
- Capture the observed PR 1 scope from `origin/main...origin/codex/beta-safety-release`.
- Define the exact PR title/body, pre-open checklist, required gates, owner
  assignments, board update note, and stop rules for PR 1.
- Keep product code, runtime contracts, UI copy, localization dictionaries,
  package metadata, installer artifacts, checksums, and GitHub auth storage
  untouched in this docs-only stage.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- PR 1 cannot be opened until collaborator-authenticated access exists.

Agent assignments:

- Runtime A30: sanity-check PR 1 for shared event compatibility only. Block if
  later runtime loop, provider adapter, Python runtime policy, or continuation
  metadata changes are folded into PR 1.
- Desktop UX U30: validate default-branch guard, Russian command text,
  mock/demo isolation, localized UI copy, renderer isolation, strict grep, and
  no fake success states.
- Release R30: own PR 1 opening, package metadata, icon assets, CI/release docs,
  package/checksum decision, public beta blocker wording, and keeping the PR
  draft until gate evidence is attached.
- QA Q30: own full gate evidence, i18n 261/4, no-secret/no-artifact policy,
  default-branch guard tests, Russian command tests, task-store blocked tests,
  and board row completeness before PR 2 starts.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md`

## Wave 31: PR 2 Runtime Redaction Launch Packet

Last sync: 2026-07-12 Europe/Minsk.

Scope:

- Add a second-PR launch packet for `codex/runtime-redaction-harness`.
- Capture the observed PR 2 scope from
  `origin/codex/beta-safety-release...origin/codex/runtime-redaction-harness`.
- Define the one-at-a-time and stacked-review bases, exact PR title/body,
  pre-open checklist, runtime gates, owner assignments, board update note, and
  stop rules for PR 2.
- Keep product code, runtime implementation, UI copy, localization dictionaries,
  package metadata, installer artifacts, checksums, and GitHub auth storage
  untouched in this docs-only stage.

Current blocker:

- Public GitHub repository view shows `Pull requests 0`.
- Local `gh` is not authenticated.
- PR 2 cannot be opened until collaborator-authenticated access exists and PR 1
  is either merged or the team explicitly chooses stacked review.

Agent assignments:

- Runtime A31: own PR 2 scope, redaction API shape, pytest coverage, eval
  evidence, ruff result, fake-secret fixtures, and no leakage of later runtime
  status/resume changes into PR 2.
- Desktop UX U31: no code ownership; confirm no renderer, preload, IPC, UI copy,
  locale dictionary, or desktop layout files are in the PR 2 diff.
- Release R31: no package ownership; confirm no package metadata, icon assets,
  workflow/package config, generated installer artifacts, or checksum refresh
  are included.
- QA Q31: own no-secret/no-artifact audit, fake-token fixture review, runtime
  gate evidence, PR 1 dependency state, and board row completeness before PR 3
  starts.

Merge gates:

- `git diff --check`
- `npm run i18n:check`

Primary output:

- `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md`
