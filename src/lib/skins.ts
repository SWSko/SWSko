/** Vzhľady webu – ukladajú sa v prehliadači, farby sú v src/styles.css ([data-skin]). */
export type ThemeMode = "light" | "dark";
export type Skin = "neon" | "aurora";
export type Appearance = "system" | ThemeMode | Skin;
/** Uložená voľba; `null` = návštevník si ešte nič nevybral. */
export type StoredTheme = ThemeMode | "system";

export const THEME_STORAGE_KEY = "sws-theme";
export const SKIN_STORAGE_KEY = "sws-skin";
/** „0“ = blýskanie v pozadí Polárnej žiary je vypnuté. */
export const LIGHTNING_STORAGE_KEY = "sws-lightning";

/** Vzhľad pre každého, kto si nevybral iný (rovnako v skripte v __root.tsx). */
export const DEFAULT_SKIN: Skin = "aurora";

export const isSkin = (v: unknown): v is Skin => v === "neon" || v === "aurora";

/** Farba lišty prehliadača / nainštalovanej aplikácie. */
export const THEME_COLORS: Record<ThemeMode | Skin, string> = {
  light: "#eef3f8",
  dark: "#0b1220",
  neon: "#20242f",
  aurora: "#0b1528",
};

/** Neónový vzhľad platí len v tmavom režime; vo svetlom zostáva zapamätaný. */
export function appearanceOf(stored: StoredTheme | null, skin: Skin | null): Appearance {
  if (stored === "light" || stored === "system") return stored;
  return skin ?? stored ?? DEFAULT_SKIN;
}
