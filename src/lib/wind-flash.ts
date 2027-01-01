import { isMountainStation } from "./shmu-stations";
import { toKmh, WIND_LEVELS, windLevel } from "./wind-constants";

/** Silný vietor (od 54 km/h) sa oznámi, až keď zasiahne aspoň toľko okresov; nebezpečný hneď. */
export const WIND_FLASH_MIN_OKRESY = 3;
/** Nárazy za toto obdobie sa zhrnú do jednej správy. */
export const WIND_FLASH_WINDOW_MS = 60 * 60_000;

export type FlashGust = {
  name: string;
  okres: string | null;
  lon: number;
  /** m/s */
  gust: number;
  measuredAt: string;
};

export type WindFlash = {
  message: string;
  severity: "info" | "warning" | "danger";
  /** čas najnovšieho silného nárazu */
  measuredAt: string;
};

/** „Na západe a v strede Slovenska“ podľa polohy zasiahnutých staníc. */
function whereText(lons: number[]): string {
  const parts = [
    lons.some((l) => l < 18.8) && "na západe",
    lons.some((l) => l >= 18.8 && l < 20) && "v strede",
    lons.some((l) => l >= 20) && "na východe",
  ].filter((p): p is string => !!p);
  const text = parts.length > 2 ? "na viacerých miestach" : parts.join(" a ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} Slovenska`;
}

const station = (g: FlashGust) => `${g.name} ${toKmh(g.gust)} km/h`;

/**
 * Jedna súhrnná flash správa o vetre. Horské stanice ju samy nespustia
 * (fúka tam takmer stále), len sa do nej doplnia. Bez silného vetra vráti null.
 */
export function buildWindFlash(gusts: FlashGust[]): WindFlash | null {
  const strong = gusts.filter((g) => g.gust >= WIND_LEVELS.report).sort((a, b) => b.gust - a.gust);
  const byOkres = new Map<string, FlashGust>();
  for (const g of strong)
    if (g.okres && !isMountainStation(g.name) && !byOkres.has(g.okres)) byOkres.set(g.okres, g);
  const low = [...byOkres.values()];
  const valley = strong.filter((g) => g.okres && !isMountainStation(g.name));
  const top = low[0];
  if (!top) return null;
  const level = windLevel(top.gust);
  if (level === "report" && low.length < WIND_FLASH_MIN_OKRESY) return null;

  // pri nebezpečnom vetre sa miesto určí len podľa okresov, kde je naozaj nebezpečný
  const hit = level === "report" ? low : low.filter((g) => g.gust >= WIND_LEVELS.warning);
  const where = whereText(hit.map((g) => g.lon));
  const what = level === "report" ? "fúka silný vietor" : "fúka nebezpečný vietor";
  const mountain = strong.find((g) => isMountainStation(g.name));
  const message =
    `💨 ${where} ${what}. Najsilnejšie nárazy za poslednú hodinu: ` +
    `${low.slice(0, 3).map(station).join(", ")}.` +
    (mountain ? ` Na horách ${station(mountain)}.` : "");

  return {
    message,
    severity: level === "danger" ? "danger" : level === "warning" ? "warning" : "info",
    measuredAt: valley.reduce((m, g) => (g.measuredAt > m ? g.measuredAt : m), top.measuredAt),
  };
}
