# PR Opening Packet

Last sync: 2026-07-11 Europe/Minsk.

This packet is the ready-to-use pull request handoff for the accepted
beta-hardening stack.

For the safer pre-merge split recommended by Release, use
`docs/STACKED_PR_PLAN.md`. For ready-to-copy titles and bodies for each
sequential PR, use `docs/SEQUENTIAL_PR_PACKETS.md`. For live PR number, gate,
signoff, and merge tracking, use `docs/PR_MERGE_EXECUTION_BOARD.md`. For
collaborator auth and safe PR opening, use `docs/GITHUB_PR_AUTH_RUNBOOK.md`.
For review comments and failing checks after PR opening, use
`docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md`.
For the last-mile operator queue after auth, use
`docs/PR_OPENING_OPERATOR_QUEUE.md`.
For the first sequential PR launch packet, use
`docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md`.
For the second sequential PR launch packet, use
`docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md`.

## Current Status

- Code stack branch: `codex/native-chip-keyboard-smoke`
- Latest HQ planning branch: `codex/sequential-pr-plan`
- Latest HQ packet branch: `codex/sequential-pr-packets`
- Latest HQ execution-board branch: `codex/pr-merge-execution-board`
- Latest HQ auth-runbook branch: `codex/github-auth-pr-runbook`
- Latest HQ triage-runbook branch: `codex/pr-review-ci-triage`
- Latest HQ operator-queue branch: `codex/pr-opening-operator-queue`
- Latest HQ PR1 launch branch: `codex/pr1-beta-safety-launch-packet`
- Latest HQ PR2 launch branch: `codex/pr2-runtime-redaction-launch-packet`
- Use `codex/sequential-pr-plan` for an aggregate review PR that includes the
  Wave 24 split plan, or `codex/native-chip-keyboard-smoke` for the code/smoke
  stack without the extra planning document.
- Use `codex/sequential-pr-packets` only as a docs-tail PR after the sequential
  plan, or fold it into the final planning PR.
- Use `codex/pr-merge-execution-board` only as the final docs-tail PR or fold it
  into the final planning/packet PR.
- Use `codex/github-auth-pr-runbook` only as the final docs-tail PR or fold it
  into the final planning/packet/execution-board PR.
- Use `codex/pr-review-ci-triage` only as the final docs-tail PR or fold it
  into the final planning/packet/execution-board/auth-runbook PR.
- Use `codex/pr-opening-operator-queue` only as the final docs-tail PR or fold
  it into the final planning/packet/execution-board/auth-runbook/triage PR.
- Use `codex/pr1-beta-safety-launch-packet` only as the final docs-tail PR or
  fold it into the final planning/packet/execution-board/auth-runbook/triage
  operator PR.
- Use `codex/pr2-runtime-redaction-launch-packet` only as the final docs-tail
  PR or fold it into the final planning/packet/execution-board/auth-runbook/
  triage/operator/PR1-launch PR.
- Code/smoke head: `2434a25 Add localized command chip keyboard smoke`
- Current PR head also includes this PR-opening handoff packet. Run
  `git log -1 --oneline` before opening the PR if an exact latest SHA is needed.
- Base branch: `main`
- Public GitHub repository view shows `Pull requests 0`.
- Local `gh pr list` is blocked until `gh auth login` or `GH_TOKEN` is
  configured.
- GitHub connector repo permissions are read-only for this repository
  (`pull=true`, `push=false`).
- Draft PR creation through the GitHub connector was attempted and blocked by
  GitHub with `422 must be a collaborator`.

## Open PR URL

Use this URL from a signed-in GitHub account with collaborator permissions:

```text
https://github.com/Enkorrin1/gpt/compare/main...codex/sequential-pr-plan?quick_pull=1
```

Code/smoke stack URL without Wave 24 planning docs:

```text
https://github.com/Enkorrin1/gpt/compare/main...codex/native-chip-keyboard-smoke?quick_pull=1
```

Alternative GitHub URL:

```text
https://github.com/Enkorrin1/gpt/pull/new/codex/native-chip-keyboard-smoke
```

## Suggested Title

```text
Prepare beta autopilot safety, resume, and command workflows
```

## Suggested Body

```markdown
## Summary

- hardens beta release safety gates, release handoff docs, and internal installer status
- adds runtime redaction, retry/status events, edit-proposal path policy, and resumable continuation contracts
- persists resumable blocked runs in the desktop task model and wires guarded continuation from the renderer
- adds structured chat commands plus discoverable composer chips for tests, commit, push, PR, and commit & push
- refines command chip accessibility/state semantics and adds focused renderer helper coverage
- closes native-language command chip keyboard smoke across `ru`, `en`, `es`, and `pt-BR`
- documents the sequential PR split plan recommended before merge

## Verification

Pre-PR gates on code/smoke head `2434a25`, followed by docs-only
`git diff --check` and `npm run i18n:check` for this handoff packet:

- `git status --short --branch` clean against `origin/codex/native-chip-keyboard-smoke`
- `git diff --check`
- `npm run i18n:check` - 261 keys across 4 locales
- `npm run typecheck`
- `npm run test` - 40 Vitest tests passed
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests` - 20 tests passed
- `npm run agent:evals` - 8 eval cases passed
- `npm audit --audit-level=moderate` - 0 vulnerabilities
- renderer isolation grep in `apps/desktop/src` - no direct Node/Electron API matches
- `npm --workspace apps/desktop run build`
- built-renderer Chrome smoke for command chips across `en`, `ru`, `es`, and `pt-BR` at `1240x760` and `720x760`

## Release Notes

- Open this as a draft review PR for the accepted beta-hardening stack.
- No package rebuild or checksum refresh is required for the Wave 19-23 renderer/test/docs tail.
- Wave 22 smoke uses the built renderer in browser fallback mode; it does not claim packaged Electron shell coverage.
- Public beta is still blocked by Windows signing, macOS signing/notarization, final icon quality, and the final public release/update path.

## Merge Order

1. `codex/beta-safety-release` - `584ee9b`
2. `codex/runtime-redaction-harness` - `7b195e1`
3. `codex/runtime-status-events` - `53dec8d`
4. `codex/runtime-path-policy` - `8f21aca`
5. `codex/runtime-resume-contract` - `1349778`
6. `codex/desktop-blocked-mapping` - `b4fa00a`
7. `codex/renderer-blocked-resume` - `1c099aa`
8. `codex/blocked-run-continue` - `a74a414`
9. `codex/structured-chat-commands` - `b6dae9e`
10. `codex/command-affordance-chips` - `7501b51`
11. `codex/command-chip-state-model` - `353eb93`
12. `codex/stack-merge-readiness` - `d7e4c21`
13. `codex/native-chip-keyboard-smoke` - `2434a25`
14. `codex/sequential-pr-plan` - latest HQ split-plan branch

## Rollback

- Revert tail UI command-chip branches in reverse order for command UI regressions.
- Revert blocked/resume branches together if continuation metadata mapping regresses.
- Stop before runtime branches and rerun pytest/evals if runtime policy/status behavior regresses.
- Do not refresh installer artifacts from this PR unless Release explicitly requests a package handoff refresh.
```

## Unblock Paths

1. Open the PR manually from the URL above while signed into a GitHub account
   with collaborator permissions.
2. Run `gh auth login` locally with a collaborator account, then create a draft
   PR with the title/body above.
3. Add the GitHub connector identity as a collaborator, then retry connector PR
   creation.

Do not merge until the full PR gate set in `docs/STACK_MERGE_READINESS.md`
passes on the final review branch.
