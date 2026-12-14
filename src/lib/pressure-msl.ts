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
