import type { ReactNode } from "react";
import { sk, type TranslationKey } from "./dictionaries";

export type { TranslationKey };
/** Web je len po slovensky. */
export type Lang = "sk";
export const HTML_LANG: Record<Lang, string> = { sk: "sk-SK" };

/** Text podľa kľúča s doplnením premenných {name}. Použiteľné aj na serveri. */
export function translate(
  _lang: Lang,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  let text: string = sk[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

type T = (key: TranslationKey, vars?: Record<string, string | number>) => string;
const t: T = (key, vars) => translate("sk", key, vars);
const CTX = { lang: "sk" as Lang, t };

/** Ponechané kvôli kompatibilite – nič neprepína. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useLanguage(): { lang: Lang; t: T } {
  return CTX;
}

/** Skratka: const t = useT(); t("nav.home") */
export function useT(): T {
  return t;
}
