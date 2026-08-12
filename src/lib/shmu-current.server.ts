import { SHMU_STATION_MAP, isPlausibleTemp } from "@/lib/shmu-stations";
import type { StationReading } from "@/lib/station-types";

/** Server-only čítanie posledných 1-minútových meraní zo SHMÚ open data. */
const SHMU_PATH = "/meteorology/climate/now/data";
const SHMU_HOSTS = ["https://opendata.shmu.sk", "http://opendata.shmu.sk"];

type ShmuRow = {
  ind_kli?: number;
  minuta?: string;
  t?: number | null;
  tlak?: number | null;
  vlh_rel?: number | null;
  vie_pr_rych?: number | null;
  vie_max_rych?: number | null;
  vie_pr_smer?: number | null;
  zra_uhrn?: number | null;
  sln_trv?: number | null;
  sneh_pokr?: number | null;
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

async function latestShmuFile(folder: string): Promise<string | null> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return null;
  const html = await res.text();
  const files = [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
  return files.length ? files[files.length - 1]! : null;
}

/** Oficiálne merania automatických staníc SHMÚ (1-min hodnoty). */
export async function fetchShmuReadings(): Promise<StationReading[]> {
  for (const offset of [0, -1]) {
    const folder = skDayFolder(offset);
    const file = await latestShmuFile(folder);
    if (!file) continue;
    const res = await shmuFetch(`/${folder}/${file}`);
    if (!res) continue;
    const payload = (await res.json()) as { data?: Array<ShmuRow> };
    const latest = new Map<number, ShmuRow & { minuta: string; t: number }>();
    for (const r of payload.data ?? []) {
      if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
      const prev = latest.get(r.ind_kli);
      if (!prev || prev.minuta < r.minuta) {
        latest.set(r.ind_kli, { ...r, minuta: r.minuta, t: r.t });
      }
    }
    const readings: StationReading[] = [];
    for (const [ind, v] of latest) {
      const station = SHMU_STATION_MAP[ind];
      if (!station) continue;
      if (!isPlausibleTemp(v.t, station.name)) continue;
      readings.push({
        id: `shmu-${ind}`,
        name: station.name,
        temp: v.t,
        // SHMÚ uvádza čas v SEČ (UTC+1) po celý rok
        obsTime: `${v.minuta}+01:00`,
        lat: station.lat,
        lon: station.lon,
        source: "SHMÚ",
        humidity: num(v.vlh_rel),
        wind: num(v.vie_pr_rych),
        gust: num(v.vie_max_rych),
        windDir: num(v.vie_pr_smer),
        pressure: num(v.tlak),
        rain: num(v.zra_uhrn),
        sunshine: num(v.sln_trv),
        snow: plausibleSnow(v.sneh_pokr, v.t),
      });
    }
    if (readings.length) return readings;
  }
  return [];
}
