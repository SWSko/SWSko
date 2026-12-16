import type { TranslationKey } from "@/i18n/dictionaries";

/** Prekladový kľúč pre názov javu; neznáme javy ostávajú v pôvodnom znení. */
export function javKey(typ: string): TranslationKey | null {
  const key = `jav.${typ}` as TranslationKey;
  return key;
}

/** Preloží názov javu cez zadanú funkciu prekladu, inak vráti originál. */
export function javLabel(
  typ: string,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  const key = javKey(typ);
  if (!key) return typ;
  const out = t(key);
  return out === key ? typ : out;
}
