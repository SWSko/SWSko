import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DICTIONARIES, LANGS, sk, type Lang, type TranslationKey } from "./dictionaries";

export type { Lang, TranslationKey };
export { LANGS };

export const LANG_STORAGE_KEY = "sws.lang";

export const LANG_LABELS: Record<Lang, string> = {
  sk: "SK",
  en: "EN",
  de: "DE",
};

export const LANG_NAMES: Record<Lang, string> = {
  sk: "Slovenčina",
  en: "English",
  de: "Deutsch",
};

export const HTML_LANG: Record<Lang, string> = {
  sk: "sk-SK",
  en: "en",
  de: "de",
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as string[]).includes(value);
}

/** Preklad bez Reactu — použiteľný aj na serveri (automatické hlásenia). */
export function translate(
  lang: Lang,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[lang] as Partial<Record<TranslationKey, string>>;
  let text = dict[key] ?? sk[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

/** Jazyk podľa nastavenia prehliadača: nemecký → de, iný cudzí → en, inak sk. */
export function detectBrowserLang(): Lang {
  if (typeof navigator === "undefined") return "sk";
  const list = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of list) {
    const code = (raw || "").toLowerCase();
    if (code.startsWith("sk") || code.startsWith("cs")) return "sk";
    if (code.startsWith("de")) return "de";
    if (code.startsWith("en")) return "en";
  }
  return list.length ? "en" : "sk";
}

type Ctx = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
};

const LangContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Na serveri aj pri hydratácii začíname slovenčinou, aby sa značky zhodovali.
  const [lang, setLangState] = useState<Lang>("sk");

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(LANG_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const next = isLang(stored) ? stored : detectBrowserLang();
    setLangState(next);
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      /* súkromný režim */
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
    }),
    [lang, setLang],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLanguage(): Ctx {
  const ctx = useContext(LangContext);
  if (ctx) return ctx;
  // Bezpečný fallback, ak by komponent bol mimo poskytovateľa.
  return { lang: "sk", setLang: () => {}, t: (key, vars) => translate("sk", key, vars) };
}

/** Skratka: const t = useT(); t("nav.home") */
export function useT() {
  return useLanguage().t;
}
