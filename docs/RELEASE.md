# Release Checklist

AI Developer Desktop is currently pre-beta. Release artifacts are for internal
testing until signing, notarization, and final icon quality are complete.

## Before Every Release

- `npm run i18n:check`
- `npm run typecheck`
- `npm run test`
- `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests`
- `npm run agent:evals`
- `npm audit --audit-level=moderate`
- Manual smoke test on macOS.
- Manual smoke test on Windows.

## Required Gates

- All delivered UI strings localized to `ru/en/es/pt-BR`.
- No real secrets in source files.
- Desktop security flags enabled.
- Agent risky actions require confirmation.
- Installer generated for both target platforms.
- Electron remains pinned to an exact version in `apps/desktop/package.json` and
  `package-lock.json`.
- Release notes include current known blockers for signing, notarization, and
  icon polish.

## Packaging

```bash
npm run package
```

Windows output:

- `apps/desktop/dist-installers/AI Developer Desktop Setup 0.1.0.exe`
- Send this installer only to trusted internal testers until signing is ready.

## Windows Internal Handoff

Before sending the Windows installer:

- Confirm the installer was produced by `npm run package`.
- Generate a SHA256 checksum:

```powershell
Get-FileHash -Algorithm SHA256 "apps\desktop\dist-installers\AI Developer Desktop Setup 0.1.0.exe" | Format-List
```

- Send the `.exe`, the SHA256 value, and the unsigned-build warning together.

Tester warning:

This is an unsigned internal Windows build. Windows SmartScreen or antivirus
tools may warn before install. Only install it if it came directly from the
project maintainer and the SHA256 checksum matches.

First-run tester steps:

1. Install and launch AI Developer Desktop.
2. Select a local test Git repository, not an important production repo.
3. Configure an AI provider key if needed.
4. Connect GitHub only if testing PR creation.
5. Start with Review mode and inspect diffs before applying changes.
6. Use Autopilot only in a disposable or test repository.
7. Report installer warnings, launch failures, Python runtime issues, GitHub
   auth issues, and the packaging/version shown in the app.

macOS output:

- `apps/desktop/dist-installers/AI Developer Desktop 0.1.0.dmg`
- The DMG is not public-beta ready until Developer ID signing and notarization are configured.

## CI Packaging

The normal CI job runs i18n, TypeScript, Vitest, Python tests, agent evals, and
npm audit. Installer packaging is intentionally manual through
`workflow_dispatch` so release artifacts are not produced on every push.

## Current Blockers

- Windows code signing certificate is not configured.
- macOS Developer ID signing and notarization are not configured.
- Current icons are generated placeholders for pre-beta packaging smoke tests.
- GitHub CLI is not authenticated locally; PR creation must use app OAuth or a
  configured token.
