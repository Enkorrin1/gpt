import { randomUUID } from "node:crypto";
import type { GitHubDeviceFlowPollResult, GitHubDeviceFlowStartResult } from "@ai-dev/shared";
import type { GitHubAuthStore } from "./githubAuthStore";

const DEVICE_CODE_URL = "https://github.com/login/device/code";
const ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";
const DEFAULT_SCOPES = ["repo", "read:user"];

interface ActiveDeviceFlow {
  flowId: string;
  deviceCode: string;
  expiresAtMs: number;
  intervalSeconds: number;
}

interface DeviceCodeResponse {
  device_code?: unknown;
  user_code?: unknown;
  verification_uri?: unknown;
  expires_in?: unknown;
  interval?: unknown;
  error?: unknown;
  error_description?: unknown;
}

interface AccessTokenResponse {
  access_token?: unknown;
  scope?: unknown;
  token_type?: unknown;
  error?: unknown;
  error_description?: unknown;
}

interface GitHubUserResponse {
  login?: unknown;
}

export class GitHubDeviceFlowService {
  private readonly activeFlows = new Map<string, ActiveDeviceFlow>();

  constructor(private readonly authStore: GitHubAuthStore) {}

  async start(): Promise<GitHubDeviceFlowStartResult> {
    const clientId = this.authStore.getClientId();
    if (!this.authStore.getStatus().encryptionAvailable) {
      throw new Error("OS encryption is not available for GitHub OAuth token storage.");
    }

    const payload = await postGitHubOAuthForm<DeviceCodeResponse>(DEVICE_CODE_URL, {
      client_id: clientId,
      scope: DEFAULT_SCOPES.join(" ")
    });

    if (typeof payload.error === "string") {
      throw new Error(typeof payload.error_description === "string" ? payload.error_description : payload.error);
    }

    if (
      typeof payload.device_code !== "string" ||
      typeof payload.user_code !== "string" ||
      typeof payload.verification_uri !== "string" ||
      typeof payload.expires_in !== "number"
    ) {
      throw new Error("GitHub returned an invalid device flow response.");
    }

    const intervalSeconds = typeof payload.interval === "number" && payload.interval > 0 ? payload.interval : 5;
    const flowId = `github_flow_${randomUUID()}`;
    const expiresAtMs = Date.now() + payload.expires_in * 1000;
    this.activeFlows.set(flowId, {
      flowId,
      deviceCode: payload.device_code,
      expiresAtMs,
      intervalSeconds
    });

    return {
      flowId,
      userCode: payload.user_code,
      verificationUri: payload.verification_uri,
      expiresAt: new Date(expiresAtMs).toISOString(),
      intervalSeconds
    };
  }

  async poll(flowId: string): Promise<GitHubDeviceFlowPollResult> {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      return {
        flowId,
        state: "expired",
        intervalSeconds: 5,
        message: "GitHub device flow is not active."
      };
    }

    if (Date.now() >= flow.expiresAtMs) {
      this.activeFlows.delete(flowId);
      return {
        flowId,
        state: "expired",
        intervalSeconds: flow.intervalSeconds,
        message: "GitHub device code expired."
      };
    }

    const payload = await postGitHubOAuthForm<AccessTokenResponse>(ACCESS_TOKEN_URL, {
      client_id: this.authStore.getClientId(),
      device_code: flow.deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code"
    });

    if (typeof payload.error === "string") {
      if (payload.error === "authorization_pending") {
        return { flowId, state: "pending", intervalSeconds: flow.intervalSeconds };
      }
      if (payload.error === "slow_down") {
        flow.intervalSeconds += 5;
        return { flowId, state: "slowDown", intervalSeconds: flow.intervalSeconds };
      }
      if (payload.error === "expired_token") {
        this.activeFlows.delete(flowId);
        return { flowId, state: "expired", intervalSeconds: flow.intervalSeconds };
      }
      if (payload.error === "access_denied") {
        this.activeFlows.delete(flowId);
        return { flowId, state: "denied", intervalSeconds: flow.intervalSeconds };
      }

      return {
        flowId,
        state: "error",
        intervalSeconds: flow.intervalSeconds,
        message: typeof payload.error_description === "string" ? payload.error_description : payload.error
      };
    }

    if (typeof payload.access_token !== "string") {
      return {
        flowId,
        state: "error",
        intervalSeconds: flow.intervalSeconds,
        message: "GitHub did not return an access token."
      };
    }

    const scopes = typeof payload.scope === "string" && payload.scope.trim() ? payload.scope.split(",").map((scope) => scope.trim()) : DEFAULT_SCOPES;
    const login = await fetchGitHubLogin(payload.access_token).catch(() => undefined);
    const authStatus = this.authStore.saveOAuthToken(payload.access_token, { accountLogin: login, scopes });
    this.activeFlows.delete(flowId);

    return {
      flowId,
      state: "authorized",
      intervalSeconds: flow.intervalSeconds,
      authStatus
    };
  }
}

async function postGitHubOAuthForm<T>(url: string, values: Record<string, string>): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams(values).toString()
  });

  return (await response.json()) as T;
}

async function fetchGitHubLogin(token: string): Promise<string | undefined> {
  const response = await fetch(GITHUB_USER_URL, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2026-03-10"
    }
  });

  if (!response.ok) {
    return undefined;
  }

  const payload = (await response.json()) as GitHubUserResponse;
  return typeof payload.login === "string" ? payload.login : undefined;
}
