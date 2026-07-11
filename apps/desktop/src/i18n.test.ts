import { describe, expect, it } from "vitest";
import { getInitialLocale, localeStorageKey, normalizeLocale } from "./i18n";

type TestLocaleScope = Parameters<typeof getInitialLocale>[0];

describe("i18n initial locale", () => {
  it("normalizes supported locale variants", () => {
    expect(normalizeLocale("en-US")).toBe("en");
    expect(normalizeLocale("ru-RU")).toBe("ru");
    expect(normalizeLocale("es-ES")).toBe("es");
    expect(normalizeLocale("pt_BR")).toBe("pt-BR");
    expect(normalizeLocale("fr-FR")).toBeUndefined();
  });

  it("prefers the stored locale over browser languages", () => {
    const scope = {
      localStorage: {
        getItem: (key: string) => (key === localeStorageKey ? "pt-BR" : null)
      },
      navigator: {
        language: "en-US",
        languages: ["ru-RU", "es-ES"]
      }
    } as unknown as TestLocaleScope;

    expect(getInitialLocale(scope)).toBe("pt-BR");
  });

  it("falls back to browser languages when storage is unavailable", () => {
    const scope = {
      localStorage: {
        getItem: () => {
          throw new Error("storage blocked");
        }
      },
      navigator: {
        language: "en-US",
        languages: ["es-MX"]
      }
    } as unknown as TestLocaleScope;

    expect(getInitialLocale(scope)).toBe("es");
  });

  it("defaults to English when no supported locale is available", () => {
    const scope = {
      localStorage: {
        getItem: () => "fr-FR"
      },
      navigator: {
        language: "de-DE",
        languages: ["fr-FR", "de-DE"]
      }
    } as unknown as TestLocaleScope;

    expect(getInitialLocale(scope)).toBe("en");
  });
});
