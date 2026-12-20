import { useCallback, useEffect, useState } from "react";

/** Radarový produkt SHMÚ: CAPPI 2 km (zrážky pri zemi) alebo maximum odrazivosti v stĺpci. */
export type RadarProduct = "cappi2km" | "zmax";

const KEY = "sws.radar.product";
const EVENT = "sws-radar-product";

function read(): RadarProduct {
  try {
    return localStorage.getItem(KEY) === "zmax" ? "zmax" : "cappi2km";
  } catch {
    return "cappi2km";
  }
}

/** Zvolený produkt – pamätá sa v prehliadači a platí na všetkých radarových mapách naraz. */
export function useRadarProduct(): [RadarProduct, (p: RadarProduct) => void] {
  const [product, setState] = useState<RadarProduct>("cappi2km");
  useEffect(() => {
    setState(read());
    const sync = () => setState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const set = useCallback((p: RadarProduct) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {
      /* súkromný režim */
    }
    setState(p);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [product, set];
}

/** Dotaz pre /api/public/radar/shmu/* (CAPPI 2 km je na serveri predvolený). */
export function radarProductQuery(p: RadarProduct, sep: "?" | "&" = "?"): string {
  return p === "zmax" ? `${sep}p=zmax` : "";
}
