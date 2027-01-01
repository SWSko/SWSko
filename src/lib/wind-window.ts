import type { StationDayGust } from "@/lib/wind-day.functions";

/** Obdobia (v hodinách), za ktoré si admin stiahne obrázok s najvyššími nárazmi. */
export const WIND_WINDOWS = [6, 12, 24] as const;
const HOUR = 3_600_000;

export type WindWindow = { hours: number; from: number; to: number };
/** Jedna hodina meraní; `complete` = nechýba žiadny súbor. */
export type WindHourPart = { stations: StationDayGust[]; complete: boolean };

const format = (ms: number, options: Intl.DateTimeFormatOptions) =>
  new Date(ms).toLocaleString("sk-SK", { ...options, timeZone: "Europe/Bratislava" });
const day = (ms: number) => format(ms, { day: "numeric", month: "numeric" });
const time = (ms: number) => format(ms, { hour: "2-digit", minute: "2-digit" });
const overMidnight = (w: WindWindow) => day(w.from) !== day(w.to);

/** „1. 1. 12:00 – 2. 1. 12:00“, v rámci jedného dňa „1. 1. 12:00 – 18:00“. */
export const windowLabel = (w: WindWindow) =>
  `${day(w.from)} ${time(w.from)} – ${overMidnight(w) ? `${day(w.to)} ` : ""}${time(w.to)}`;

/** Čas nárazu; keď obdobie prechádza cez polnoc, aj s dátumom. */
export function gustTime(iso: string, w: WindWindow): string {
  const at = Date.parse(iso);
  return overMidnight(w) ? `${day(at)} ${time(at)}` : time(at);
}

type Options = {
  hours: number;
  signal: AbortSignal;
  onProgress: (text: string) => void;
  hour: (start: number, from: number) => Promise<WindHourPart>;
};

/**
 * Najvyšší náraz každej stanice za posledné hodiny. Hodiny sa čítajú po jednej, rýchlejšie
 * sťahovanie by SHMÚ na čas odmietlo. `gaps` = hodiny, ktoré sa nenačítali celé.
 */
export async function loadWindWindow(
  o: Options,
): Promise<{ stations: StationDayGust[]; range: WindWindow; gaps: number }> {
  const to = Date.now();
  const from = to - o.hours * HOUR;
  const starts: number[] = [];
  for (let t = Math.floor(from / HOUR) * HOUR; t < to; t += HOUR) starts.push(t);
  const best = new Map<string, StationDayGust>();
  const read = async (start: number) => {
    const part = await o.hour(start, from);
    o.signal.throwIfAborted();
    for (const s of part.stations) {
      const prev = best.get(s.stationId);
      if (!prev || s.gust > prev.gust) best.set(s.stationId, s);
    }
    return part.complete;
  };
  const incomplete: number[] = [];
  for (const [i, start] of starts.entries()) {
    o.onProgress(`Načítavam merania: ${i} / ${starts.length} hodín`);
    if (!(await read(start))) incomplete.push(start);
  }
  let gaps = 0;
  for (const [i, start] of incomplete.entries()) {
    o.onProgress(`Dočítavam chýbajúce merania: ${i + 1} / ${incomplete.length}`);
    let complete = false;
    // po hodine, ktorá sa ani opakovane nenačítala, sa už ďalšie neskúšajú
    for (let attempt = 1; attempt <= 3 && !complete && !gaps; attempt++) {
      await new Promise((r) => setTimeout(r, 4000 * attempt));
      o.signal.throwIfAborted();
      complete = await read(start);
    }
    if (!complete) gaps++;
  }
  return { stations: [...best.values()], range: { hours: o.hours, from, to }, gaps };
}
