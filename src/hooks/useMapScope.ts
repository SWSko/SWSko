import { useCallback, useEffect, useState } from "react";
import { isMapScope, type MapScope } from "@/lib/map-scope";

const KEY = "sws.map.scope";
const PARAM = "oblast";

/** Jedna spoločná voľba oblasti pre všetky mapy. */
let current: MapScope = "SK";
const listeners = new Set<(s: MapScope) => void>();

function broadcast(s: MapScope) {
  current = s;
  for (const fn of listeners) fn(s);
}

/** Nastaví oblasť mimo komponentu (napr. pri prepnutí krajiny na úvodnej obrazovke). */
export function setMapScope(s: MapScope) {
  if (s === current) return;
  broadcast(s);
  try {
    window.localStorage.setItem(KEY, s);
  } catch {
    /* ignorujeme */
  }
}

/** Zvolená oblasť mapy (adresa ?oblast=…, inak uložená v prehliadači). */
export function useMapScope(): [MapScope, (s: MapScope) => void] {
  const [scope, setScope] = useState<MapScope>(current);

  useEffect(() => {
    listeners.add(setScope);
    let next: MapScope | null = null;
    try {
      const fromUrl = new URLSearchParams(window.location.search).get(PARAM);
      if (isMapScope(fromUrl)) next = fromUrl;
      else {
        const saved = window.localStorage.getItem(KEY);
        if (isMapScope(saved)) next = saved;
        else {
          // Bez uloženej voľby sa riadime krajinou zvolenou na úvodnej obrazovke.
          const home = window.localStorage.getItem("sws.home.country");
          if (home === "CZ" || home === "AT") next = "CE";
        }
      }
    } catch {
      /* localStorage nemusí byť dostupný */
    }
    if (next && next !== current) broadcast(next);
    else setScope(current);
    return () => {
      listeners.delete(setScope);
    };
  }, []);

  const change = useCallback((s: MapScope) => {
    broadcast(s);
    try {
      window.localStorage.setItem(KEY, s);
      const url = new URL(window.location.href);
      url.searchParams.set(PARAM, s);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* ignorujeme */
    }
  }, []);

  return [scope, change];
}
