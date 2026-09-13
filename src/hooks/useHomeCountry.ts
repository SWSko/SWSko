import { useCallback, useEffect, useState } from "react";
import type { CountryCode } from "@/lib/countries";
import { setMapScope } from "@/hooks/useMapScope";

const KEY = "sws.home.country";

function isCountry(v: unknown): v is CountryCode {
  return v === "SK" || v === "CZ" || v === "AT";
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
  const [country, setCountry] = useState<CountryCode>(current);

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
    // Pri voľbe CZ/AT majú mapy predvolene oblasť Stredná Európa, pri SK Slovensko.
    setMapScope(c === "SK" ? "SK" : "CE");
    try {
      window.localStorage.setItem(KEY, c);
    } catch {
      /* ignorujeme */
    }
  }, []);

  return [country, change];
}
