import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";
import ptBR from "./locales/pt-BR.json";
import ru from "./locales/ru.json";

export const localeStorageKey = "ai-dev.locale";
export const supportedLocales = ["en", "ru", "es", "pt-BR"] as const;

export type SupportedLocale = (typeof supportedLocales)[number];

type LocaleGlobal = typeof globalThis & {
  localStorage?: Pick<Storage, "getItem">;
  navigator?: Pick<Navigator, "language" | "languages">;
};

export function normalizeLocale(locale: string | null | undefined): SupportedLocale | undefined {
  const normalized = locale?.trim().replace("_", "-").toLowerCase();
  if (!normalized) {
    return undefined;
  }

  if (normalized === "pt-br" || normalized === "pt") {
    return "pt-BR";
  }

  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }

  if (normalized === "ru" || normalized.startsWith("ru-")) {
    return "ru";
  }

  if (normalized === "es" || normalized.startsWith("es-")) {
    return "es";
  }

  return undefined;
}

function readStoredLocale(scope: LocaleGlobal): string | null {
  try {
    return scope.localStorage?.getItem(localeStorageKey) ?? null;
  } catch {
    return null;
  }
}

export function getInitialLocale(scope: LocaleGlobal = globalThis): SupportedLocale {
  const browserLanguages = scope.navigator?.languages ?? [];
  const candidates = [readStoredLocale(scope), ...browserLanguages, scope.navigator?.language];

  for (const candidate of candidates) {
    const locale = normalizeLocale(candidate);
    if (locale) {
      return locale;
    }
  }

  return "en";
}

function updateDocumentLanguage(locale: string): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

const initialLocale = getInitialLocale();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ru: { translation: ru },
    es: { translation: es },
    "pt-BR": { translation: ptBR }
  },
  lng: initialLocale,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false
  }
});

updateDocumentLanguage(initialLocale);
i18n.on("languageChanged", updateDocumentLanguage);

export default i18n;
