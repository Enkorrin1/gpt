# GitHub Integration

## MVP

Use a local token or OAuth device flow to:

- identify the remote repository;
- list recent PRs later;
- push a task branch;
- create a draft PR;
- show PR URL and status.

Current Stage 2 slice:

- detects `origin` GitHub remote from local Git config;
- blocks PR creation until the task has a saved local commit;
- blocks PR creation on dirty worktrees, detached HEAD, base branch, unsupported remotes, or missing token;
- reads `GITHUB_TOKEN` or `GH_TOKEN` only in Electron main;
- suggests a deterministic task branch name: `ai-dev/<task-slug>-<task-id-suffix>`;
- creates or switches to the task branch only after an explicit user click;
- pushes the current branch with local Git credentials;
- creates a draft PR through GitHub REST `POST /repos/{owner}/{repo}/pulls`;
- refreshes PR status with `GET /repos/{owner}/{repo}/pulls/{pull_number}`;
- aggregates legacy commit statuses from `GET /repos/{owner}/{repo}/commits/{ref}/status`;
- aggregates GitHub Checks API runs from `GET /repos/{owner}/{repo}/commits/{ref}/check-runs`;
- polls PR status automatically while the GitHub inspector is open and still supports manual refresh;
- stores the created PR URL/number in the local SQLite state.
- supports in-app GitHub OAuth device authorization when `GITHUB_OAUTH_CLIENT_ID` or `AI_DEV_GITHUB_CLIENT_ID` is configured;
- stores OAuth access tokens encrypted with Electron `safeStorage` under app `userData`;
- still accepts `GITHUB_TOKEN` or `GH_TOKEN` for local development, with env tokens taking precedence over stored OAuth tokens.

Renderer code never receives the raw token.

## OAuth Device Flow

The desktop app starts GitHub device authorization from Electron main, shows the short user code in the GitHub inspector, and polls for completion only after the user asks it to check. Successful authorization saves only the encrypted token plus non-secret metadata such as login, scopes, and update time.

Required local configuration for in-app sign-in:

```bash
GITHUB_OAUTH_CLIENT_ID=<your-github-oauth-app-client-id>
```

No OAuth client secret is stored in the desktop app for this flow.

## Post-MVP

Move from OAuth/token auth to a GitHub App:

- least-privilege repo permissions;
- better organization installation flow;
- webhooks for checks and PR updates;
- cleaner enterprise story.

## Branch Flow

1. Detect default branch.
2. Create task branch:
   `ai-dev/<task-slug>`
3. Commit approved changes.
4. Push branch.
5. Open draft PR.
6. Store PR URL in local task run.

For the current MVP slice, branch creation is explicit: the app shows a task branch gate and the user clicks `Create branch`. The app does not silently switch branches.

## PR Body Template

```md
## Summary

- ...

## Verification

- ...

## Agent Trace

Run ID: ...
Model: ...
```
