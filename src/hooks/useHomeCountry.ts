import { useCallback, useEffect, useState } from "react";
import type { CountryCode } from "@/lib/reports.functions";

const KEY = "sws.home.country";

function isCountry(v: unknown): v is CountryCode {
  return v === "SK" || v === "CZ" || v === "AT";
}

/** Zvolená krajina úvodnej obrazovky (uložená v prehliadači, predvolene SK). */
export function useHomeCountry(): [CountryCode, (c: CountryCode) => void] {
  const [country, setCountry] = useState<CountryCode>("SK");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (isCountry(saved)) setCountry(saved);
    } catch {
      /* localStorage nemusí byť dostupný */
    }
  }, []);

  const change = useCallback((c: CountryCode) => {
    setCountry(c);
    try {
      window.localStorage.setItem(KEY, c);
    } catch {
      /* ignorujeme */
    }
  }, []);

  return [country, change];
}
