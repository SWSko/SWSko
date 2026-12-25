import { useCallback, useEffect, useState } from "react";
import {
  appearanceOf,
  DEFAULT_SKIN,
  isSkin,
  LIGHTNING_STORAGE_KEY,
  SKIN_STORAGE_KEY,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  type Appearance,
  type Skin,
  type StoredTheme,
  type ThemeMode,
} from "@/lib/skins";

const CHANGE_EVENT = "sws-theme-change";

function systemTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function storedTheme(): StoredTheme | null {
  const v = read(THEME_STORAGE_KEY);
  return v === "light" || v === "dark" || v === "system" ? v : null;
}

function storedSkin(): Skin | null {
  const v = read(SKIN_STORAGE_KEY);
  if (isSkin(v)) return v;
  return storedTheme() === null ? DEFAULT_SKIN : null;
}

function applyTheme(theme: ThemeMode, skin: Skin | null) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  if (skin) root.dataset["skin"] = skin;
  else delete root.dataset["skin"];
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLORS[theme === "dark" ? (skin ?? theme) : theme]);
}

/** Vzhľad webu: bez voľby platí DEFAULT_SKIN, po výbere sa uloží v prehliadači. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [appearance, setAppearanceState] = useState<Appearance>(DEFAULT_SKIN);
  const [lightning, setLightningState] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const stored = storedTheme();
      const skin = storedSkin();
      const next = stored === "system" ? systemTheme() : (stored ?? "dark");
      setTheme(next);
      setAppearanceState(appearanceOf(stored, skin));
      setLightningState(read(LIGHTNING_STORAGE_KEY) !== "0");
      applyTheme(next, skin);
    };
    setMounted(true);
    sync();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", sync);
    // hlavička a profil sú samostatné – o zmene si dajú vedieť (aj medzi kartami)
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback(() => {
    // predvolený vzhľad si zapamätáme, aby sa po návrate zo svetlého obnovil
    write(SKIN_STORAGE_KEY, storedSkin());
    write(THEME_STORAGE_KEY, theme === "dark" ? "light" : "dark");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [theme]);

  const setAppearance = useCallback((next: Appearance) => {
    write(SKIN_STORAGE_KEY, isSkin(next) ? next : null);
    write(THEME_STORAGE_KEY, isSkin(next) ? "dark" : next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const setLightning = useCallback((on: boolean) => {
    write(LIGHTNING_STORAGE_KEY, on ? null : "0");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { theme, appearance, setAppearance, lightning, setLightning, toggle, mounted };
}
