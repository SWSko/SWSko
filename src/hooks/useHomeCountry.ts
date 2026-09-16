import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { isCountryCode, type CountryCode } from "@/lib/countries";

const KEY = "sws.home.country";

function isCountry(v: unknown): v is CountryCode {
  return isCountryCode(v);
}

/** Jedna spoločná hodnota pre všetky komponenty (hlavička aj úvodná stránka). */
let current: CountryCode = "SK";
const listeners = new Set<(c: CountryCode) => void>();

function broadcast(c: CountryCode) {
  current = c;
  for (const fn of listeners) fn(c);
}

/** Zvolená krajina úvodnej obrazovky (uložená v prehliadači, predvolene SK). */
export function useHomeCountry(): [CountryCode, (c: CountryCode) => void] {
  const [, setCountry] = useState<CountryCode>(current);
  // počas hydratácie vždy "SK", aby sa server a prehliadač zhodli
  const country = useSyncExternalStore(
    (cb) => {
      listeners.add(cb as (c: CountryCode) => void);
      return () => listeners.delete(cb as (c: CountryCode) => void);
    },
    () => current,
    () => "SK" as CountryCode,
  );

  useEffect(() => {
    listeners.add(setCountry);
    try {
      const saved = window.localStorage.getItem(KEY);
      if (isCountry(saved) && saved !== current) broadcast(saved);
      else setCountry(current);
    } catch {
      /* localStorage nemusí byť dostupný */
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && isCountry(e.newValue)) broadcast(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(setCountry);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const change = useCallback((c: CountryCode) => {
    broadcast(c);
    try {
      window.localStorage.setItem(KEY, c);
    } catch {
      /* ignorujeme */
    }
  }, []);

  return [country, change];
}
