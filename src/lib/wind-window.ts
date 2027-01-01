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

/** Polnoc slovenského dňa (YYYY-MM-DD) v zimnom aj letnom čase. */
function dayStart(key: string): number {
  const summer = Date.parse(`${key}T00:00:00+02:00`);
  return Number(format(summer, { hour: "numeric", hourCycle: "h23" }).replace(/\D/g, "")) === 0
    ? summer
    : Date.parse(`${key}T00:00:00+01:00`);
}

type Progress = { signal: AbortSignal; onProgress: (text: string) => void };
type Result = { stations: StationDayGust[]; gaps: number };

/**
 * Najvyšší náraz každej stanice v období. Hodiny sa čítajú po jednej, rýchlejšie sťahovanie by
 * SHMÚ na čas odmietlo. `gaps` = hodiny, ktoré sa nenačítali celé.
 */
async function loadGustHours(
  o: Progress & { from: number; to: number; hour: (start: number) => Promise<WindHourPart> },
): Promise<Result> {
  const starts: number[] = [];
  for (let t = Math.floor(o.from / HOUR) * HOUR; t < o.to; t += HOUR) starts.push(t);
  const best = new Map<string, StationDayGust>();
  const read = async (start: number) => {
    const part = await o.hour(start);
    o.signal.throwIfAborted();
    keepStrongest(best, part.stations);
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
  return { stations: [...best.values()], gaps };
}

function keepStrongest(best: Map<string, StationDayGust>, stations: StationDayGust[]) {
  for (const s of stations) {
    const prev = best.get(s.stationId);
    if (!prev || s.gust > prev.gust) best.set(s.stationId, s);
  }
}

/** Najvyššie nárazy za posledných `hours` hodín. */
export async function loadWindWindow(
  o: Progress & { hours: number; hour: (start: number, from: number) => Promise<WindHourPart> },
): Promise<Result & { range: WindWindow }> {
  const to = Date.now();
  const from = to - o.hours * HOUR;
  const result = await loadGustHours({ ...o, from, to, hour: (start) => o.hour(start, from) });
  return { ...result, range: { hours: o.hours, from, to } };
}

/** Denné maximá z minútových meraní; len keď niektoré chýbajú, doplnia sa z databázy. */
export async function loadWindDay(
  o: Progress & {
    day: string;
    hour: (start: number) => Promise<WindHourPart>;
    stored: () => Promise<StationDayGust[]>;
  },
): Promise<Result> {
  const from = dayStart(o.day);
  const next = new Date(Date.parse(`${o.day}T12:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10);
  const result = await loadGustHours({
    ...o,
    from,
    to: Math.min(Date.now(), dayStart(next)),
  });
  if (!result.gaps) return result;
  const best = new Map(result.stations.map((s) => [s.stationId, s]));
  keepStrongest(best, await o.stored());
  return { stations: [...best.values()], gaps: result.gaps };
}
