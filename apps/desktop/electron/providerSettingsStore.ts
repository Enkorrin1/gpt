import { safeStorage } from "electron";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type {
  ModelProviderId,
  ProviderAuthStatus,
  ProviderSettingsSnapshot,
  PythonRuntimeStatus,
  SaveProviderSettingsRequest
} from "@ai-dev/shared";

type SecretProviderId = "openai" | "anthropic";

interface StoredSecret {
  encryptedKeyBase64: string;
  updatedAt: string;
}

interface StoredProviderSettings {
  defaultProvider: ModelProviderId;
  defaultModel: string;
  localBaseUrl?: string;
  secrets: Partial<Record<SecretProviderId, StoredSecret>>;
}

const DEFAULT_PROVIDER: ModelProviderId = "openai";
const DEFAULT_MODEL = "gpt-4.1";
const DEFAULT_LOCAL_BASE_URL = "http://localhost:11434";
const PROVIDERS: ModelProviderId[] = ["openai", "anthropic", "local"];

function sanitizeProvider(value: unknown): ModelProviderId {
  return typeof value === "string" && PROVIDERS.includes(value as ModelProviderId) ? (value as ModelProviderId) : DEFAULT_PROVIDER;
}

function sanitizeModel(value: unknown, fallback = DEFAULT_MODEL): string {
  const model = typeof value === "string" ? value.trim() : "";
  return model ? model.replace(/\s+/g, "-").slice(0, 80) : fallback;
}

function sanitizeOptionalUrl(value: unknown): string | undefined {
  const url = typeof value === "string" ? value.trim() : "";
  return url ? url.slice(0, 240) : undefined;
}

function envVarForProvider(provider: SecretProviderId): string {
  return provider === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY";
}

function getEnvSecret(provider: SecretProviderId): string {
  return (process.env[envVarForProvider(provider)] || "").trim();
}

export class ProviderSettingsStore {
  constructor(private readonly storagePath: string) {}

  getSnapshot(python: PythonRuntimeStatus): ProviderSettingsSnapshot {
    const stored = this.readSettings();
    const defaultProvider = stored.defaultProvider;
    const defaultModel = stored.defaultModel;

    return {
      defaultProvider,
      defaultModel,
      modelRoute: this.buildModelRoute(stored),
      localBaseUrl: stored.localBaseUrl,
      encryptionAvailable: safeStorage.isEncryptionAvailable(),
      providers: [
        this.getAuthStatus("openai", stored),
        this.getAuthStatus("anthropic", stored),
        {
          provider: "local",
          configured: true,
          source: "environment",
          envVar: "AI_DEV_LOCAL_BASE_URL"
        }
      ],
      python
    };
  }

  save(request: SaveProviderSettingsRequest, python: PythonRuntimeStatus): ProviderSettingsSnapshot {
    const current = this.readSettings();
    const next: StoredProviderSettings = {
      defaultProvider: sanitizeProvider(request.defaultProvider),
      defaultModel: sanitizeModel(request.defaultModel, current.defaultModel),
      localBaseUrl: sanitizeOptionalUrl(request.localBaseUrl) ?? current.localBaseUrl,
      secrets: { ...current.secrets }
    };

    if (request.defaultProvider === "local" && !sanitizeOptionalUrl(request.localBaseUrl)) {
      next.localBaseUrl = DEFAULT_LOCAL_BASE_URL;
    }

    if (request.clearOpenAIKey) {
      delete next.secrets.openai;
    }
    if (request.clearAnthropicKey) {
      delete next.secrets.anthropic;
    }

    this.setSecret(next, "openai", request.openaiApiKey);
    this.setSecret(next, "anthropic", request.anthropicApiKey);
    this.writeSettings(next);
    return this.getSnapshot(python);
  }

  getModelRoute(): string {
    return this.buildModelRoute(this.readSettings());
  }

  getProviderEnvironment(): NodeJS.ProcessEnv {
    const stored = this.readSettings();
    const env: NodeJS.ProcessEnv = {};
    const openaiKey = this.getStoredSecret("openai", stored);
    const anthropicKey = this.getStoredSecret("anthropic", stored);

    if (!process.env.OPENAI_API_KEY && openaiKey) {
      env.OPENAI_API_KEY = openaiKey;
    }
    if (!process.env.ANTHROPIC_API_KEY && anthropicKey) {
      env.ANTHROPIC_API_KEY = anthropicKey;
    }
    if (!process.env.AI_DEV_LOCAL_BASE_URL && stored.localBaseUrl) {
      env.AI_DEV_LOCAL_BASE_URL = stored.localBaseUrl;
    }

    return env;
  }

  private buildModelRoute(stored: StoredProviderSettings): string {
    return `${stored.defaultProvider}/${stored.defaultModel}`;
  }

  private setSecret(stored: StoredProviderSettings, provider: SecretProviderId, value?: string): void {
    const secret = value?.trim();
    if (!secret) {
      return;
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("OS encryption is not available for provider key storage.");
    }

    stored.secrets[provider] = {
      encryptedKeyBase64: safeStorage.encryptString(secret).toString("base64"),
      updatedAt: new Date().toISOString()
    };
  }

  private getAuthStatus(provider: SecretProviderId, stored: StoredProviderSettings): ProviderAuthStatus {
    const envVar = envVarForProvider(provider);
    if (getEnvSecret(provider)) {
      return {
        provider,
        configured: true,
        source: "environment",
        envVar
      };
    }

    const encrypted = stored.secrets[provider];
    return {
      provider,
      configured: Boolean(encrypted),
      source: encrypted ? "encrypted" : "missing",
      envVar,
      updatedAt: encrypted?.updatedAt
    };
  }

  private getStoredSecret(provider: SecretProviderId, stored: StoredProviderSettings): string | undefined {
    const encrypted = stored.secrets[provider];
    if (!encrypted) {
      return undefined;
    }

    try {
      return safeStorage.decryptString(Buffer.from(encrypted.encryptedKeyBase64, "base64"));
    } catch {
      return undefined;
    }
  }

  private readSettings(): StoredProviderSettings {
    try {
      const parsed = JSON.parse(readFileSync(this.storagePath, "utf8")) as Partial<StoredProviderSettings>;
      const defaultProvider = sanitizeProvider(parsed.defaultProvider);
      return {
        defaultProvider,
        defaultModel: sanitizeModel(parsed.defaultModel, defaultProvider === "anthropic" ? "claude-sonnet" : DEFAULT_MODEL),
        localBaseUrl: sanitizeOptionalUrl(parsed.localBaseUrl) ?? DEFAULT_LOCAL_BASE_URL,
        secrets: parsed.secrets && typeof parsed.secrets === "object" ? parsed.secrets : {}
      };
    } catch {
      return {
        defaultProvider: DEFAULT_PROVIDER,
        defaultModel: DEFAULT_MODEL,
        localBaseUrl: DEFAULT_LOCAL_BASE_URL,
        secrets: {}
      };
    }
  }

  private writeSettings(settings: StoredProviderSettings): void {
    mkdirSync(dirname(this.storagePath), { recursive: true });
    writeFileSync(this.storagePath, JSON.stringify(settings, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  clear(): void {
    rmSync(this.storagePath, { force: true });
  }
}
