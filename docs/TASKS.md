# Parallel Team Tasks

Current master roadmap: `docs/FINAL_PRODUCT_PLAN.md`.
Current beta hardening plan: `docs/BETA_IMPROVEMENT_PLAN.md`.

## Active Phase: Agent Autopilot

- Current stage: Full-access automation mode.
- Completed stage: Git commit flow is implemented and verified by local build/type/i18n/test checks.
- Completed in this stage: GitHub remote detection, task branch creation, PR readiness gate, draft PR creation, local PR persistence, OAuth device auth with encrypted local token storage, combined commit status, Checks API aggregation, and automatic PR status polling in the GitHub inspector.
- Completed hardening slice: Electron renderer sandbox is enabled, the Python sidecar is included in packaged app resources, provider planning adapters are isolated, and agent evals cover prompt-injection, destructive-command, secret-redaction, and fallback cases.
- Completed write slice: provider plans can emit file edit proposals, the Python agent emits proposal-only diffs without writing to disk, the desktop UI shows apply/reject approval cards, Electron main verifies content hashes before applying edits, and evals cover proposal-only writes.
- Completed review UX slice: diff inspector supports unified/split review modes, multi-file edit proposals can be batch applied or rejected, and the new review controls are localized across `ru/en/es/pt-BR`.
- Completed autopilot slice: desktop can launch the agent in `Review` or `Autopilot`; Autopilot writes bounded repository files directly, runs tests after writes, emits `file.changed` events, and supports one-step commit/push from the inspector or chat commands like `commit and push` / `коммит и пуш`.
- Add persistent per-file review state for changed files.
- Gate task approval on reviewed files.
- Persist editable commit draft preview.
- Keep multiple local projects open in the left workspace rail.
- Add per-file revert proposal UI behind explicit approval.
- Keep Review mode approvals available, while Autopilot mode can write and commit/push after explicit mode selection or user command.
- Keep the approved desktop cockpit design intact.
- Preserve localization coverage for `ru/en/es/pt-BR`.

## Track A: Desktop Shell

- Build app layout: sidebar, task board, execution feed, diff inspector.
- Add repo picker and settings panel.
- Add keyboard-friendly task composer.
- Add local state persistence.

## Track B: Agent Runtime

- Implement Python event emitter.
- Add provider adapter interface. Done for OpenAI, Anthropic, and local OpenAI-compatible planning calls.
- Add shell command tool with allow/deny policy.
- Add Git diff and test execution tools.
- Add approval-resumable write/apply flow for file edit proposals. Done for proposal emission, desktop apply, and reject.

## Track C: Git/GitHub

- Detect repo remote, branch, dirty state.
- Implement branch creation and commit flow.
- Add GitHub auth MVP.
- Create draft PR from approved diff.

## Track D: Localization

- Maintain `ru/en/es/pt-BR` dictionaries.
- Run missing-key checks in CI.
- Review copy quality before release.

## Track E: Packaging

- Configure electron-builder. Python sidecar resources are now bundled under app resources.
- Produce macOS and Windows dev builds.
- Prepare signing/notarization checklist.
- Add auto-update research after MVP.

## Track F: Safety And QA

- Define command approval policy.
- Add event schema tests.
- Add UI smoke tests.
- Add prompt injection, destructive-operation, secret-redaction, provider fallback, and file edit approval eval cases. First golden eval suite is in `evals/agent`.

## Track G: Provider Settings

- Add Settings dialog for provider/model routing.
- Store OpenAI and Anthropic keys encrypted in desktop `userData`.
- Keep environment keys as development override.
- Surface Python runtime diagnostics.
- Route new tasks and agent runs through the selected `provider/model`.
