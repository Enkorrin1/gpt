import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PythonRuntimeStatus } from "@ai-dev/shared";
import { ProviderSettingsStore } from "./providerSettingsStore";

vi.mock("electron", () => ({
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (value: string) => Buffer.from(`encrypted:${value}`, "utf8"),
    decryptString: (value: Buffer) => value.toString("utf8").replace(/^encrypted:/, "")
  }
}));

const python: PythonRuntimeStatus = {
  command: "python",
  available: true,
  version: "Python 3.14.0"
};

let tempDir = "";
const originalOpenAIEnv = process.env.OPENAI_API_KEY;
const originalAnthropicEnv = process.env.ANTHROPIC_API_KEY;
const originalLocalBaseUrlEnv = process.env.AI_DEV_LOCAL_BASE_URL;

function createStore(): ProviderSettingsStore {
  tempDir = mkdtempSync(join(tmpdir(), "ai-dev-provider-settings-"));
  return new ProviderSettingsStore(join(tempDir, "provider-settings.json"));
}

describe("ProviderSettingsStore", () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.AI_DEV_LOCAL_BASE_URL;
  });

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
    if (typeof originalOpenAIEnv === "string") {
      process.env["OPENAI_API_KEY"] = originalOpenAIEnv;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
    if (typeof originalAnthropicEnv === "string") {
      process.env["ANTHROPIC_API_KEY"] = originalAnthropicEnv;
    } else {
      delete process.env.ANTHROPIC_API_KEY;
    }
    if (typeof originalLocalBaseUrlEnv === "string") {
      process.env["AI_DEV_LOCAL_BASE_URL"] = originalLocalBaseUrlEnv;
    } else {
      delete process.env.AI_DEV_LOCAL_BASE_URL;
    }
  });

  it("stores default model route and encrypted provider keys without exposing raw key status", () => {
    const store = createStore();
    const saved = store.save({
      defaultProvider: "anthropic",
      defaultModel: "claude-sonnet",
      anthropicApiKey: "test-anthropic-key"
    }, python);

    expect(saved.modelRoute).toBe("anthropic/claude-sonnet");
    expect(saved.providers.find((provider) => provider.provider === "anthropic")).toMatchObject({
      configured: true,
      source: "encrypted"
    });
    expect(store.getProviderEnvironment()).toMatchObject({
      ANTHROPIC_API_KEY: "test-anthropic-key"
    });
  });

  it("prefers environment keys over encrypted keys in status and process env", () => {
    const store = createStore();
    store.save({
      defaultProvider: "openai",
      defaultModel: "gpt-4.1",
      openaiApiKey: "saved-openai-key"
    }, python);
    process.env.OPENAI_API_KEY = "env-openai-key";

    const snapshot = store.getSnapshot(python);

    expect(snapshot.providers.find((provider) => provider.provider === "openai")).toMatchObject({
      configured: true,
      source: "environment",
      envVar: "OPENAI_API_KEY"
    });
    expect(store.getProviderEnvironment().OPENAI_API_KEY).toBeUndefined();
  });

  it("clears encrypted provider keys when requested", () => {
    const store = createStore();
    store.save({
      defaultProvider: "openai",
      defaultModel: "gpt-4.1",
      openaiApiKey: "saved-openai-key"
    }, python);

    const snapshot = store.save({
      defaultProvider: "openai",
      defaultModel: "gpt-4.1",
      clearOpenAIKey: true
    }, python);

    expect(snapshot.providers.find((provider) => provider.provider === "openai")).toMatchObject({
      configured: false,
      source: "missing"
    });
    expect(store.getProviderEnvironment().OPENAI_API_KEY).toBeUndefined();
  });

  it("does not override local provider base URL from the environment", () => {
    const store = createStore();
    store.save({
      defaultProvider: "local",
      defaultModel: "qwen2.5-coder",
      localBaseUrl: "http://stored.local:11434"
    }, python);
    process.env.AI_DEV_LOCAL_BASE_URL = "http://env.local:11434";

    expect(store.getProviderEnvironment().AI_DEV_LOCAL_BASE_URL).toBeUndefined();
  });
});
