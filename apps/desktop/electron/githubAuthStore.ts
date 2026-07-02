import { safeStorage } from "electron";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { GitHubAuthStatus } from "@ai-dev/shared";

interface StoredGitHubAuth {
  source: "oauth";
  encryptedTokenBase64: string;
  accountLogin?: string;
  scopes: string[];
  updatedAt: string;
}

export class GitHubAuthStore {
  constructor(private readonly storagePath: string) {}

  getStatus(): GitHubAuthStatus {
    const envConfigured = Boolean((process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim());
    if (envConfigured) {
      return {
        configured: true,
        source: "environment",
        scopes: [],
        oauthClientConfigured: this.isOAuthClientConfigured(),
        encryptionAvailable: safeStorage.isEncryptionAvailable()
      };
    }

    const stored = this.readStoredAuth();
    return {
      configured: Boolean(stored),
      source: stored ? "oauth" : undefined,
      accountLogin: stored?.accountLogin,
      scopes: stored?.scopes ?? [],
      updatedAt: stored?.updatedAt,
      oauthClientConfigured: this.isOAuthClientConfigured(),
      encryptionAvailable: safeStorage.isEncryptionAvailable()
    };
  }

  isOAuthClientConfigured(): boolean {
    return Boolean((process.env.GITHUB_OAUTH_CLIENT_ID || process.env.AI_DEV_GITHUB_CLIENT_ID || "").trim());
  }

  getClientId(): string {
    const clientId = (process.env.GITHUB_OAUTH_CLIENT_ID || process.env.AI_DEV_GITHUB_CLIENT_ID || "").trim();
    if (!clientId) {
      throw new Error("GitHub OAuth client ID is not configured.");
    }

    return clientId;
  }

  getAccessToken(): string | null {
    const envToken = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
    if (envToken) {
      return envToken;
    }

    const stored = this.readStoredAuth();
    if (!stored) {
      return null;
    }

    try {
      return safeStorage.decryptString(Buffer.from(stored.encryptedTokenBase64, "base64"));
    } catch {
      return null;
    }
  }

  saveOAuthToken(token: string, metadata: { accountLogin?: string; scopes: string[] }): GitHubAuthStatus {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("OS encryption is not available for GitHub OAuth token storage.");
    }

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw new Error("GitHub OAuth token is empty.");
    }

    mkdirSync(dirname(this.storagePath), { recursive: true });
    const stored: StoredGitHubAuth = {
      source: "oauth",
      encryptedTokenBase64: safeStorage.encryptString(trimmedToken).toString("base64"),
      accountLogin: metadata.accountLogin,
      scopes: metadata.scopes,
      updatedAt: new Date().toISOString()
    };
    writeFileSync(this.storagePath, JSON.stringify(stored, null, 2), { encoding: "utf8", mode: 0o600 });
    return this.getStatus();
  }

  clearOAuthToken(): GitHubAuthStatus {
    rmSync(this.storagePath, { force: true });
    return this.getStatus();
  }

  private readStoredAuth(): StoredGitHubAuth | null {
    try {
      const parsed = JSON.parse(readFileSync(this.storagePath, "utf8")) as Partial<StoredGitHubAuth>;
      if (parsed.source !== "oauth" || typeof parsed.encryptedTokenBase64 !== "string") {
        return null;
      }

      return {
        source: "oauth",
        encryptedTokenBase64: parsed.encryptedTokenBase64,
        accountLogin: typeof parsed.accountLogin === "string" ? parsed.accountLogin : undefined,
        scopes: Array.isArray(parsed.scopes) && parsed.scopes.every((scope) => typeof scope === "string") ? parsed.scopes : [],
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString()
      };
    } catch {
      return null;
    }
  }
}
