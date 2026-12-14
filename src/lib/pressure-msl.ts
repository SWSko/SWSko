import type { StationReading } from "@/lib/station-types";
import { SHMU_STATION_ALT } from "@/lib/shmu-station-alt";

/** Nad touto výškou (m) je výška stanice z modelu terénu príliš nepresná na prepočet. */
export const MSL_MAX_ALT = 1200;

/**
 * Prepočet tlaku na stanici na hladinu mora (barometrická rovnica podľa
 * výšky stanice a aktuálnej teploty). Vráti null, ak výšku nepoznáme
 * alebo je stanica príliš vysoko.
 */
export function reduceToMsl(
  pressure: number,
  altM: number | undefined,
  tempC: number,
): number | null {
  if (altM == null || !Number.isFinite(altM) || altM > MSL_MAX_ALT) return null;
  if (!Number.isFinite(pressure) || !Number.isFinite(tempC)) return null;
  const k = 0.0065 * altM;
  return pressure * Math.pow(1 - k / (tempC + k + 273.15), -5.257);
}

/** Výška stanice SHMÚ z id „shmu-<ind_kli>“. */
export function shmuAltitude(id: string): number | undefined {
  const m = /^shmu-(\d+)$/.exec(id);
  return m ? SHMU_STATION_ALT[Number(m[1])] : undefined;
}

const SOURCE_COUNTRY: Partial<Record<StationReading["source"], string>> = {
  ČHMÚ: "CZ",
  "Open-Meteo": "CZ",
  GeoSphere: "AT",
  IMGW: "PL",
  HungaroMet: "HU",
};

/** Kľúč stanice susednej krajiny v tlakovej bilancii („AT:11369“), pre SR null. */
export function neighborKey(r: Pick<StationReading, "id" | "source">): string | null {
  const cc = SOURCE_COUNTRY[r.source];
  return cc ? `${cc}:${r.id}` : null;
}

/**
 * Tlak na hladine mora pre ľubovoľnú stanicu. IMGW (Poľsko) a Open-Meteo už
 * posielajú tlak prepočítaný na hladinu mora; ostatné zdroje tlak na stanici,
 * ktorý sa prepočíta z výšky stanice (SR z modelu terénu, susedia oficiálna).
 */
export function stationMsl(r: StationReading): number | null {
  const p = r.pressure;
  if (typeof p !== "number" || !Number.isFinite(p)) return null;
  if (r.source === "IMGW" || r.source === "Open-Meteo") return p >= 940 && p <= 1070 ? p : null;
  const alt = r.source === "SHMÚ" ? shmuAltitude(r.id) : r.alt;
  const msl = reduceToMsl(p, alt, r.temp);
  return msl != null && msl >= 940 && msl <= 1070 ? msl : null;
}
