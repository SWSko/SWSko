import { archiveRainSlots, archiveHours, RAIN_HOUR_MS, type RainMinute } from "./shmu-rain-archive";
import { type RangeRainRow, type PrecipRange } from "./precip-range";
import { SHMU_STATION_MAP } from "./shmu-stations";

const cache = new Map<number, { at: number; rows: RangeRainRow[] }>();
const pending = new Map<number, Promise<RangeRainRow[]>>();
type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};
/** Cache API hostingu; ak ho prostredie nepodporuje (výnimka pri prístupe), ide sa bez nej. */
function edgeCache(): EdgeCache | undefined {
  try {
    return (globalThis as typeof globalThis & { caches?: { default?: EdgeCache } }).caches?.default;
  } catch {
    return undefined;
  }
}
/** Minútové merania všetkých staníc pre jednu hodinu; `failed` = niektorý súbor chýba. */
export async function fetchArchiveMinutes(
  start: number,
): Promise<{ minutes: RainMinute[]; failed: boolean; gap: boolean }> {
  const urls: string[] = [];
  const times = new Map<string, number>();
  // Filenames use documented fixed SEC offset; rows inside use UTC.
  for (
    let at = start;
    at <= start + RAIN_HOUR_MS + 15 * 60_000 && at <= Date.now();
    at += 5 * 60_000
  ) {
    const stamp = new Date(at + RAIN_HOUR_MS).toISOString(),
      day = stamp.slice(0, 10);
    const file = `aws1min - ${day} ${stamp.slice(11, 19).replaceAll(":", "-")}.json`;
    const url = `https://opendata.shmu.sk/meteorology/climate/now/data/${day.replaceAll("-", "")}/${encodeURIComponent(file)}`;
    urls.push(url);
    times.set(url, at);
  }
  const minutes: RainMinute[] = [];
  const load = async (url: string) => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      if (!response.ok) return false;
      const body = (await response.json()) as { data?: RainMinute[] };
      if (!Array.isArray(body.data)) return false;
      minutes.push(...body.data);
      return true;
    } catch {
      return false;
    }
  };
  // SHMÚ občas niektorý súbor odmietne; ten sa skúsi ešte dvakrát
  let left = urls;
  for (let attempt = 0; attempt < 3 && left.length; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 300 * attempt));
    const bad: string[] = [];
    for (let i = 0; i < left.length; i += 4) {
      const part = left.slice(i, i + 4);
      const ok = await Promise.all(part.map(load));
      bad.push(...part.filter((_, k) => !ok[k]));
    }
    left = bad;
  }
  const failed = left.length > 0;
  // najnovší súbor ešte nemusí byť zverejnený, to nie je výpadok
  const gap = left.some((url) => times.get(url)! < Date.now() - 20 * 60_000);
  return { minutes, failed, gap };
}
async function fetchHour(start: number): Promise<RangeRainRow[]> {
  const ttl = Date.now() - start > 2 * RAIN_HOUR_MS ? 48 * RAIN_HOUR_MS : 60_000;
  const hit = cache.get(start);
  if (hit && Date.now() - hit.at < ttl) return hit.rows;
  const edge = edgeCache();
  const key = new Request(`https://swsko.sk/__weather-cache/shmu-rain-hour-v5/${start}`);
  try {
    const saved = await edge?.match(key);
    if (saved) return (await saved.json()) as RangeRainRow[];
  } catch {
    // cache nedostupná – stiahneme zo SHMÚ
  }
  const { minutes, failed } = await fetchArchiveMinutes(start);
  const rows = archiveRainSlots(minutes, SHMU_STATION_MAP, true).filter(
    (row) =>
      Date.parse(row.measured_at) > start && Date.parse(row.measured_at) <= start + RAIN_HOUR_MS,
  );
  if (rows.length && !failed) {
    cache.set(start, { at: Date.now(), rows });
    for (const hour of cache.keys()) if (hour < Date.now() - 50 * RAIN_HOUR_MS) cache.delete(hour);
    try {
      await edge?.put(
        key,
        new Response(JSON.stringify(rows), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": `public, max-age=${Math.floor(ttl / 1000)}`,
          },
        }),
      );
    } catch {
      // zápis do cache je len zrýchlenie
    }
  }
  return rows;
}
export async function warmRainHour(start: number): Promise<RangeRainRow[]> {
  const running = pending.get(start);
  if (running) return running;
  const task = fetchHour(start).finally(() => pending.delete(start));
  pending.set(start, task);
  return task;
}
/** Predvolene len úplné desaťminútovky (história staníc); `partial` pridá aj neúplné. */
export async function loadArchiveRain(
  range: PrecipRange,
  partial = false,
): Promise<RangeRainRow[]> {
  const rows: RangeRainRow[] = [];
  for (const hour of archiveHours(range)) rows.push(...(await warmRainHour(hour)));
  return partial ? rows : rows.filter((row) => row.minutes === 10);
}
