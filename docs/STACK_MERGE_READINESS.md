# Stack Merge Readiness Packet

Last sync: 2026-07-11 Europe/Minsk.

This packet is the merge handoff for the accepted beta-hardening stack. It is
intended for the first GitHub PR or stacked merge after the Wave 20 acceptance.

## Current State

- Local head: `codex/stack-merge-readiness` on top of
  `codex/command-chip-state-model`.
- Local status before this packet: clean worktree.
- Public GitHub repository view still shows `main` with no open pull requests
  visible from the anonymous page.
- `gh pr list` is blocked locally until `gh auth login` or `GH_TOKEN` is
  configured.
- Do not stage unrelated local directories such as `.gradle-logiclike/`,
  `LogicLike_mobile_build/`, or `tmp-logiclike/`.
- Do not stage caches, temporary folders, build outputs, env files, tokens, or
  installer artifacts unless the release owner explicitly includes them.

## Merge Order

Merge the stack in this order unless the release owner intentionally squashes the
whole stack into one reviewed PR:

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
12. `codex/stack-merge-readiness` - docs-only packet branch
13. `codex/native-chip-keyboard-smoke` - native-language keyboard smoke branch
14. `codex/sequential-pr-plan` - sequential PR split plan branch
15. `codex/sequential-pr-packets` - optional docs-only PR body packet branch
16. `codex/pr-merge-execution-board` - optional docs-only live PR status board
17. `codex/github-auth-pr-runbook` - optional docs-only auth and PR opening runbook
18. `codex/pr-review-ci-triage` - optional docs-only review and CI triage runbook
19. `codex/pr-opening-operator-queue` - optional docs-only authenticated PR opening queue
20. `codex/pr1-beta-safety-launch-packet` - optional docs-only first PR launch packet
21. `codex/pr2-runtime-redaction-launch-packet` - optional docs-only second PR launch packet

Do not merge a later branch before its base branch unless the whole stack is
reviewed and merged as one PR.

## Track Acceptance

- Runtime: accepted the Wave 20 tail as no-runtime, no-schema, and no-IPC work.
  Runtime gates remain pytest plus agent evals for the earlier runtime slices:
  redaction, status events, path policy, and resumable continuation metadata.
- Desktop UX: accepted blocked/resumable run display, guarded Continue,
  structured composer commands, command chips, and the chip state model.
  Required evidence is the built-renderer smoke: blocked/resumable state appears
  in feed/inspector, Continue is guarded, typed commands and chips route through
  existing gates, chips remain inside the composer, blocked chips are muted but
  clickable, `aria-disabled` is absent for guarded clickable actions, and
  `data-command-state` marks ready versus blocked actions.
- Release: accepted that the Wave 19 and Wave 20 renderer/test tail does not
  require a package rebuild or checksum refresh. Installer/package gates remain
  required only for release-facing changes or final beta handoff.
- QA/i18n/Security: accepted the full gate pass through Wave 20. Remaining
  non-blocking follow-up is native-language/keyboard smoke for the command chip
  copy and focus behavior.
- Wave 22 closes the native-language keyboard smoke follow-up by loading
  `ru/en/es/pt-BR` through stored locale preference and checking command chip
  keyboard focus, accessible titles, and layout bounds in the built renderer.

## Required Gates Before PR Or Merge

Run the full gate set on the final branch that will be proposed for merge:

```bash
git status --short
npm run i18n:check
npm run typecheck
npm run test
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
npm run agent:evals
npm audit --audit-level=moderate
git diff --check
rg -n "child_process|ipcRenderer|process\.|require\(" apps/desktop/src
```

Expected renderer isolation grep result: no matches.

Run `npm run package` only when the merge includes release-facing package,
installer, icon, or electron-builder changes, or immediately before a beta
installer handoff.

## Recent Gate Evidence

Wave 20 passed on `codex/command-chip-state-model`:

- `npm --workspace apps/desktop run test -- composerCommands`: 5 tests passed.
- `npm run i18n:check`: 261 keys across 4 locales.
- `npm run typecheck`: passed.
- `npm run test`: 36 Vitest tests passed.
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`: 20 tests
  passed.
- `npm run agent:evals`: 8 eval cases passed.
- `npm audit --audit-level=moderate`: 0 vulnerabilities.
- `git diff --check`: passed.
- Renderer isolation grep: no direct Node/Electron API matches in
  `apps/desktop/src`.
- `npm --workspace apps/desktop run build`: passed.
- Chrome smoke at `1240x760`: 5 command chips rendered inside the composer with
  no console errors.

Wave 21 is docs-only. Its local gate is `git diff --check`; the full gate set
above remains the PR/merge gate.

Wave 22 adds initial-locale coverage and built-renderer keyboard smoke for
command chips across `ru/en/es/pt-BR`; it still does not require package rebuild
or installer checksum refresh.

Wave 22 evidence:

- `npm --workspace apps/desktop run test -- i18n`: 4 tests passed.
- `npm --workspace apps/desktop run build`: passed.
- Built-renderer Chrome smoke passed for `en`, `ru`, `es`, and `pt-BR` at
  `1240x760` and `720x760`.
- Smoke checked `html lang`, 5 command chips per locale, localized group labels,
  matching `title`/`aria-label`, valid `ready`/`blocked` states, keyboard focus,
  Enter/Space activation, chip bounds inside the composer strip, and no console
  errors.
- Additional Tab-order smoke reached all five chips in stable order for every
  locale and viewport.
- This smoke uses the built renderer in browser fallback mode; it does not claim
  packaged Electron shell coverage.

Wave 23 PR-opening status:

- Draft PR opening from `codex/native-chip-keyboard-smoke` into `main` was
  attempted through the GitHub connector.
- GitHub rejected the attempt with `422 must be a collaborator` because the
  connector has read-only repo permissions.
- Use `docs/PR_OPENING_PACKET.md` to open the draft PR manually or after local
  `gh auth login` is configured with a collaborator account.

Wave 24 sequential PR status:

- Release recommends the aggregate PR as review-only.
- Use `docs/STACKED_PR_PLAN.md` to open and merge smaller sequential PRs before
  merging into `main`.

Wave 25 sequential packet status:

- Use `docs/SEQUENTIAL_PR_PACKETS.md` for ready-to-copy titles, bodies,
  verification lists, review focus, and rollback notes for each sequential PR.
- The packet branch is docs-only and can merge last or be folded into the final
  sequential-plan PR.

Wave 26 execution-board status:

- Use `docs/PR_MERGE_EXECUTION_BOARD.md` after PR opening starts to track PR
  numbers, gate evidence, owner signoffs, merge status, stop rules, and rollback
  control.
- The execution-board branch is docs-only and can merge last or be folded into
  the final docs-tail PR.

Wave 27 auth-runbook status:

- Use `docs/GITHUB_PR_AUTH_RUNBOOK.md` to unblock collaborator auth, verify
  `gh` or web UI permissions, open the first PR safely, and update the execution
  board without storing secrets.
- The auth-runbook branch is docs-only and can merge last or be folded into the
  final docs-tail PR.

Wave 28 review/CI triage status:

- Use `docs/PR_REVIEW_CI_TRIAGE_RUNBOOK.md` after PR opening to handle review
  comments, failing checks, retargeting, owner routing, board updates, and stop
  rules without broad or destructive fixes.
- The triage-runbook branch is docs-only and can merge last or be folded into
  the final docs-tail PR.

Wave 29 operator-queue status:

- Use `docs/PR_OPENING_OPERATOR_QUEUE.md` when collaborator auth is available to
  run the first PR smoke, choose one-at-a-time versus stacked-review bases, and
  return PR URLs plus gate status to the execution board.
- The operator-queue branch is docs-only and can merge last or be folded into
  the final docs-tail PR.

Wave 30 PR1 launch-packet status:

- Use `docs/PR1_BETA_SAFETY_LAUNCH_PACKET.md` when opening PR 1 to preserve the
  exact base/head, scope snapshot, owner assignments, gate list, package/checksum
  decision, and board note.
- The PR1 launch-packet branch is docs-only and can merge last or be folded into
  the final docs-tail PR.

Wave 31 PR2 launch-packet status:

- Use `docs/PR2_RUNTIME_REDACTION_LAUNCH_PACKET.md` when opening PR 2 to
  preserve the runtime redaction scope, base strategy, pytest/evals/ruff gates,
  no-secret fixture review, and Runtime/QA signoffs.
- The PR2 launch-packet branch is docs-only and can merge last or be folded into
  the final docs-tail PR.

## PR Packet

Suggested title:

```text
Prepare beta autopilot safety, resume, and command workflows
```

Suggested body:

```markdown
## Summary

- harden beta release safety gates, release handoff docs, and internal installer status
- add runtime redaction, retry/status events, edit-proposal path policy, and resumable continuation contracts
- persist resumable blocked runs in the desktop task model and wire guarded continuation from the renderer
- add structured chat commands plus discoverable composer chips for tests, commit, push, PR, and commit & push
- refine command chip accessibility/state semantics and add focused renderer helper coverage

## Verification

- npm run i18n:check
- npm run typecheck
- npm run test
- PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
- npm run agent:evals
- npm audit --audit-level=moderate
- git diff --check
- renderer isolation grep in apps/desktop/src
- renderer build and Chrome smoke for command chips

## Release Notes

- No package rebuild is required for the Wave 19-21 renderer/test/docs tail.
- Public beta is still blocked by Windows signing, macOS signing/notarization, and final icon quality.
- GitHub CLI PR inspection remains blocked locally until gh auth is configured.
```

## Rollback Plan

- Command chip regression: revert `codex/command-chip-state-model`,
  `codex/command-affordance-chips`, and then `codex/structured-chat-commands`
  as needed.
- Blocked-run continuation regression: stop before merging or revert
  `codex/blocked-run-continue`, `codex/renderer-blocked-resume`,
  `codex/desktop-blocked-mapping`, and `codex/runtime-resume-contract` in that
  order.
- Runtime policy/status regression: stop before the runtime branches and rerun
  pytest plus agent evals after the fix.
- Release packaging regression: do not refresh installer artifacts from this
  docs-only branch; rerun package and checksum only on a release-facing branch.

## Next Task Distribution

- Runtime A21: re-validate the final PR body against runtime contracts and call
  out any missing pytest/eval coverage before merge.
- Desktop UX U21: run native-language keyboard smoke for command chips in
  `ru/en/es/pt-BR`; this is not a blocker for the docs-only packet, but should
  be completed before public beta.
- Release R21: own PR opening once GitHub auth is available and decide whether
  to use one stacked PR or sequential branch merges.
- QA Q21: perform the final full gate run on the branch that will actually be
  merged, then sign off P0/P1 blockers as empty or explicit.
