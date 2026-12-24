import { useCallback, useEffect, useState } from "react";
import {
  appearanceOf,
  isSkin,
  SKIN_STORAGE_KEY,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  type Appearance,
  type Skin,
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

function storedTheme(): ThemeMode | null {
  const v = read(THEME_STORAGE_KEY);
  return v === "light" || v === "dark" ? v : null;
}

function storedSkin(): Skin | null {
  const v = read(SKIN_STORAGE_KEY);
  return isSkin(v) ? v : null;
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

/** Vzhľad webu: bez voľby sa riadi systémom, po výbere sa uloží v prehliadači. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [appearance, setAppearanceState] = useState<Appearance>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const stored = storedTheme();
      const skin = storedSkin();
      const next = stored ?? systemTheme();
      setTheme(next);
      setAppearanceState(appearanceOf(stored, skin));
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
    write(THEME_STORAGE_KEY, theme === "dark" ? "light" : "dark");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [theme]);

  const setAppearance = useCallback((next: Appearance) => {
    write(SKIN_STORAGE_KEY, isSkin(next) ? next : null);
    write(THEME_STORAGE_KEY, next === "system" ? null : isSkin(next) ? "dark" : next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { theme, appearance, setAppearance, toggle, mounted };
}
