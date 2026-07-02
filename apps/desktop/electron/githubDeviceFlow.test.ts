import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GitHubAuthStatus } from "@ai-dev/shared";
import type { GitHubAuthStore } from "./githubAuthStore";
import { GitHubDeviceFlowService } from "./githubDeviceFlow";

function jsonResponse(payload: unknown, ok = true): Response {
  return {
    ok,
    json: async () => payload
  } as Response;
}

function createAuthStoreMock(saveOAuthToken = vi.fn()): GitHubAuthStore {
  return {
    getClientId: () => "client_123",
    getStatus: () => ({
      configured: false,
      scopes: [],
      oauthClientConfigured: true,
      encryptionAvailable: true
    }),
    saveOAuthToken
  } as unknown as GitHubAuthStore;
}

describe("GitHubDeviceFlowService", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("starts a GitHub device flow", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(jsonResponse({
      device_code: "device-code",
      user_code: "ABCD-1234",
      verification_uri: "https://github.com/login/device",
      expires_in: 900,
      interval: 7
    }));

    const service = new GitHubDeviceFlowService(createAuthStoreMock());
    const flow = await service.start();

    expect(flow.userCode).toBe("ABCD-1234");
    expect(flow.verificationUri).toBe("https://github.com/login/device");
    expect(flow.intervalSeconds).toBe(7);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://github.com/login/device/code",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("returns pending while the user has not authorized yet", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        device_code: "device-code",
        user_code: "ABCD-1234",
        verification_uri: "https://github.com/login/device",
        expires_in: 900,
        interval: 5
      }))
      .mockResolvedValueOnce(jsonResponse({ error: "authorization_pending" }));

    const service = new GitHubDeviceFlowService(createAuthStoreMock());
    const flow = await service.start();
    const result = await service.poll(flow.flowId);

    expect(result).toMatchObject({
      flowId: flow.flowId,
      state: "pending",
      intervalSeconds: 5
    });
  });

  it("saves the OAuth token after successful authorization", async () => {
    const authStatus: GitHubAuthStatus = {
      configured: true,
      source: "oauth",
      accountLogin: "octocat",
      scopes: ["repo", "read:user"],
      oauthClientConfigured: true,
      encryptionAvailable: true
    };
    const saveOAuthToken = vi.fn(() => authStatus);
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({
        device_code: "device-code",
        user_code: "ABCD-1234",
        verification_uri: "https://github.com/login/device",
        expires_in: 900,
        interval: 5
      }))
      .mockResolvedValueOnce(jsonResponse({
        access_token: "test-oauth-token",
        scope: "repo,read:user",
        token_type: "bearer"
      }))
      .mockResolvedValueOnce(jsonResponse({ login: "octocat" }));

    const service = new GitHubDeviceFlowService(createAuthStoreMock(saveOAuthToken));
    const flow = await service.start();
    const result = await service.poll(flow.flowId);

    expect(saveOAuthToken).toHaveBeenCalledWith("test-oauth-token", {
      accountLogin: "octocat",
      scopes: ["repo", "read:user"]
    });
    expect(result).toMatchObject({
      flowId: flow.flowId,
      state: "authorized",
      authStatus
    });
  });
});
