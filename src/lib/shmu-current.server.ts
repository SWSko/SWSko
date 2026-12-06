import { SHMU_STATION_MAP, isPlausibleTemp } from "@/lib/shmu-stations";
import type { StationReading } from "@/lib/station-types";

/** Server-only čítanie posledných 1-minútových meraní zo SHMÚ open data. */
const SHMU_PATH = "/meteorology/climate/now/data";
const SHMU_HOSTS = ["https://opendata.shmu.sk", "http://opendata.shmu.sk"];

type ShmuRow = {
  ind_kli?: number;
  minuta?: string;
  t?: number | null;
  /** Prízemná teplota vzduchu 5 cm nad zemou. */
  tprz?: number | null;
  tlak?: number | null;
  vlh_rel?: number | null;
  vie_pr_rych?: number | null;
  vie_max_rych?: number | null;
  vie_pr_smer?: number | null;
  zra_uhrn?: number | null;
  sln_trv?: number | null;
  sneh_pokr?: number | null;
  dohl?: number | null;
};

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Senzor snehovej pokrývky (ultrazvukový diaľkomer) hlási aj v lete nezmyselné
 * hodnoty (napr. 119 cm pri 23 °C). Sneh uznáme len ako aspoň 1 cm pri teplote
 * do 3 °C, inak hodnotu zahodíme.
 */
function plausibleSnow(v: unknown, temp: number): number | null {
  const s = num(v);
  if (s == null || s < 1 || s > 600) return null;
  return temp <= 3 ? s : null;
}

async function shmuFetch(path: string): Promise<Response | null> {
  for (const host of SHMU_HOSTS) {
    try {
      const res = await fetch(`${host}${SHMU_PATH}${path}`);
      if (res.ok) return res;
    } catch {
      // skúsime ďalší protokol
    }
  }
  return null;
}

function skDayFolder(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
}

async function shmuFiles(folder: string): Promise<string[]> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return [];
  const html = await res.text();
  return [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)]
    .flatMap((match) => match[1] ? [match[1]] : [])
    .sort();
}

/**
 * Všetky 1-minútové riadky SHMÚ za posledných `minutes` minút (jeden súbor
 * pokrýva ~5 minút). Okolo polnoci doberie aj súbory predchádzajúceho dňa.
 */
export async function fetchShmuRowsWindow(
  minutes = 75,
): Promise<Array<{ ind: number; time: number; t: number | null; tprz: number | null; rain: number | null }>> {
  const need = Math.ceil(minutes / 5) + 2;
  const picked: Array<{ folder: string; file: string }> = [];
  for (const offset of [0, -1]) {
    if (picked.length >= need) break;
    const folder = skDayFolder(offset);
    const files = await shmuFiles(folder);
    for (const file of files.slice(-(need - picked.length)).reverse()) picked.push({ folder, file });
  }
  const cutoff = Date.now() - minutes * 60_000;
  const out: Array<{ ind: number; time: number; t: number | null; tprz: number | null; rain: number | null }> = [];
  const payloads = await Promise.all(
    picked.map(async ({ folder, file }) => {
      const res = await shmuFetch(`/${folder}/${file}`);
      if (!res) return [];
      try {
        const p = (await res.json()) as { data?: ShmuRow[] };
        return Array.isArray(p.data) ? p.data : [];
      } catch {
        return [];
      }
    }),
  );
  for (const rows of payloads) {
    for (const r of rows) {
      if (typeof r.ind_kli !== "number" || !r.minuta) continue;
      const time = Date.parse(`${r.minuta}Z`);
      if (!Number.isFinite(time) || time < cutoff) continue;
      out.push({ ind: r.ind_kli, time, t: num(r.t), tprz: num(r.tprz), rain: num(r.zra_uhrn) });
    }
  }
  return out;
}

/** SHMÚ občas zverejní prázdny súbor — merania nesmú byť staršie ako ~3 h. */
const MAX_AGE_MS = 3 * 60 * 60_000;

/** Oficiálne merania automatických staníc SHMÚ (1-min hodnoty). */
export async function fetchShmuReadings(): Promise<StationReading[]> {
  for (const offset of [0, -1]) {
    const folder = skDayFolder(offset);
    const files = await shmuFiles(folder);
    // od najnovšieho súboru dozadu — prázdne (bez meraní) preskočíme
    for (const file of files.slice(-24).reverse()) {
      const res = await shmuFetch(`/${folder}/${file}`);
      if (!res) continue;
      let payload: { data?: Array<ShmuRow> };
      try {
        payload = await res.json();
      } catch {
        continue;
      }
      if (!Array.isArray(payload.data) || !payload.data.length) continue;

      // zra_uhrn je úhrn za JEDNU minútu — pre 10-minútový úhrn potrebujeme
      // aj predchádzajúce súbory (jeden súbor pokrýva ~5 minút)
      const idx = files.indexOf(file);
      const rows: ShmuRow[] = [...payload.data];
      for (const prevFile of files.slice(Math.max(0, idx - 2), idx)) {
        const pr = await shmuFetch(`/${folder}/${prevFile}`);
        if (!pr) continue;
        try {
          const pp = (await pr.json()) as { data?: Array<ShmuRow> };
          if (Array.isArray(pp.data)) rows.push(...pp.data);
        } catch {
          // Chybný doplnkový súbor zrážok nesmie zahodiť dostupné teploty.
        }
      }

      const latest = new Map<number, ShmuRow & { minuta: string; t: number }>();
      for (const r of payload.data ?? []) {
        if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
        const prev = latest.get(r.ind_kli);
        if (!prev || prev.minuta < r.minuta) {
          latest.set(r.ind_kli, { ...r, minuta: r.minuta, t: r.t });
        }
      }

      // úhrn zrážok za posledných 10 minút pred časom posledného merania
      const rain10 = new Map<number, number>();
      const seen = new Set<string>();
      for (const r of rows) {
        if (typeof r.ind_kli !== "number" || !r.minuta) continue;
        const mm = num(r.zra_uhrn);
        if (mm == null || mm <= 0) continue;
        const last = latest.get(r.ind_kli);
        if (!last) continue;
        const dt = new Date(`${last.minuta}Z`).getTime() - new Date(`${r.minuta}Z`).getTime();
        if (dt < 0 || dt >= 10 * 60_000) continue;
        const key = `${r.ind_kli}|${r.minuta}`;
        if (seen.has(key)) continue;
        seen.add(key);
        rain10.set(r.ind_kli, (rain10.get(r.ind_kli) ?? 0) + mm);
      }
      const readings: StationReading[] = [];
      for (const [ind, v] of latest) {
        const station = SHMU_STATION_MAP[ind];
        if (!station) continue;
        if (!isPlausibleTemp(v.t, station.name)) continue;
        const obsTime = `${v.minuta}Z`;
        const measuredAt = Date.parse(obsTime);
        if (!Number.isFinite(measuredAt) || Date.now() - measuredAt > MAX_AGE_MS || measuredAt > Date.now() + 5 * 60_000) continue;
        readings.push({
          id: `shmu-${ind}`,
          name: station.name,
          temp: v.t,
          // SHMÚ uvádza čas merania (minuta) v UTC; názov súboru je v miestnom čase
          obsTime,
          lat: station.lat,
          lon: station.lon,
          source: "SHMÚ",
          humidity: num(v.vlh_rel),
          wind: num(v.vie_pr_rych),
          gust: num(v.vie_max_rych),
          windDir: num(v.vie_pr_smer),
          pressure: num(v.tlak),
          rain: Math.round((rain10.get(ind) ?? 0) * 100) / 100,
          sunshine: num(v.sln_trv),
          snow: plausibleSnow(v.sneh_pokr, v.t),
          visibility: (() => {
            const d = num(v.dohl);
            return d != null && d >= 0 && d <= 80000 ? Math.round(d) : null;
          })(),
        });
      }
      if (readings.length) return readings;
    }
  }
  return [];
}
