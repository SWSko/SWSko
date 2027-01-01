import { allRows } from "@/lib/all-rows";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { edgeCached } from "@/lib/server-cache";
import { tzOffsetMs } from "@/lib/temp-window.server";
import { fetchArchiveMinutes } from "@/lib/shmu-rain-archive.server";
import { strongestGusts, type MinuteRow } from "@/lib/shmu-wind.server";
import type { WindHourPart } from "@/lib/wind-window";

export type StationDayGust = {
  stationId: string;
  name: string;
  lat: number | null;
  lon: number | null;
  gust: number;
  time: string;
  /** smer vetra pri maximálnom náraze [°] */
  windDir?: number | null;
};

const TZ = "Europe/Bratislava";

function dirOf(r: {
  vie_smer_max_rych?: number | null;
  vie_pr_smer?: number | null;
}): number | null {
  const d = r.vie_smer_max_rych ?? r.vie_pr_smer;
  return typeof d === "number" && Number.isFinite(d) ? d : null;
}
const SHMU_HOSTS = ["http://opendata.shmu.sk", "https://opendata.shmu.sk"];
const SHMU_DIR = "/meteorology/climate/now/data";

async function shmuFetch(path: string): Promise<Response | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    for (const host of SHMU_HOSTS) {
      try {
        const res = await fetch(`${host}${SHMU_DIR}${path}`);
        if (res.ok) return res;
      } catch {
        /* skúsime ďalší protokol / pokus */
      }
    }
  }
  return null;
}

/** Zoznam 1-minútových súborov pre daný deň (YYYYMMDD). */
async function listMinuteFiles(folder: string): Promise<string[]> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return [];
  const html = await res.text();
  return [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
}

function localDayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Hranice lokálneho dňa (Europe/Bratislava) ako UTC ISO reťazce. */
function dayRange(day: string): { from: string; to: string } {
  const guess = Date.parse(`${day}T00:00:00Z`);
  const start = new Date(guess - tzOffsetMs(new Date(guess)));
  const end = new Date(start.getTime() + 24 * 3600_000);
  return { from: start.toISOString(), to: end.toISOString() };
}

/** Dni, pre ktoré máme v histórii staníc merania vetra (najnovšie prvé). */
export async function listGustDays(): Promise<string[]> {
  const supabase = createServerSupabaseClient();
  const [{ data: first }, { data: last }] = await Promise.all([
    supabase
      .from("station_history")
      .select("measured_at")
      .order("measured_at", { ascending: true })
      .limit(1),
    supabase
      .from("station_history")
      .select("measured_at")
      .order("measured_at", { ascending: false })
      .limit(1),
  ]);
  const a = first?.[0]?.measured_at;
  const b = last?.[0]?.measured_at;
  const days: string[] = [];
  if (a && b) {
    for (let t = new Date(a).getTime(); t <= new Date(b).getTime(); t += 3600_000) {
      const key = localDayKey(new Date(t));
      if (!days.includes(key)) days.push(key);
    }
  }
  // SHMÚ archív 1-minútových dát siaha ~30 dní dozadu
  for (let i = 0; i < 30; i += 1) {
    const key = localDayKey(new Date(Date.now() - i * 86_400_000));
    if (!days.includes(key)) days.push(key);
  }
  return days.sort().reverse();
}

/**
 * Denné maximá uložené v databáze: trvalý denný záznam a 10-minútové snímky staníc. Krátke
 * špičky v nich môžu chýbať, preto sú len zálohou, keď sa minútové merania nenačítajú.
 */
export async function fetchStationDayGusts(day: string): Promise<StationDayGust[]> {
  const supabase = createServerSupabaseClient();
  const { from, to } = dayRange(day);
  const best = new Map<string, StationDayGust>();
  const nowMs = Date.now();
  const isToday = day === localDayKey(new Date(nowMs));

  const { data: log, error: logError } = await supabase
    .from("station_daily_log")
    .select("station_id, station_name, max_gust, max_gust_at")
    .eq("country", "SK")
    .eq("day", day)
    .not("max_gust", "is", null)
    .not("max_gust_at", "is", null)
    .limit(1000);
  if (logError) throw new Error(logError.message);
  for (const r of log ?? []) {
    const key = r.station_id.replace(/\D/g, "");
    const station = SHMU_STATION_MAP[Number(key)];
    best.set(key, {
      stationId: key,
      name: r.station_name,
      lat: station?.lat ?? null,
      lon: station?.lon ?? null,
      gust: Number(r.max_gust),
      time: r.max_gust_at!,
      windDir: null,
    });
  }

  for (let page = 0; page < 40; page += 1) {
    const { data, error } = await supabase
      .from("station_history")
      .select("station_id, station_name, gust, wind_dir, measured_at")
      .not("gust", "is", null)
      .gte("measured_at", from)
      .lt("measured_at", to)
      .order("measured_at", { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    for (const r of rows) {
      const measuredAt = new Date(r.measured_at).getTime();
      if (!Number.isFinite(measuredAt) || (isToday && measuredAt > nowMs)) continue;
      const gust = Number(r.gust);
      if (!Number.isFinite(gust) || gust <= 0) continue;
      const numeric = Number(String(r.station_id).replace(/\D/g, ""));
      const key = Number.isFinite(numeric) && numeric > 0 ? String(numeric) : r.station_id;
      const prev = best.get(key);
      if (prev && prev.gust >= gust) continue;
      const station = SHMU_STATION_MAP[numeric];
      best.set(key, {
        stationId: key,
        name: r.station_name,
        lat: station?.lat ?? null,
        lon: station?.lon ?? null,
        gust,
        time: r.measured_at,
        windDir: r.wind_dir == null ? null : Number(r.wind_dir),
      });
    }
    if (rows.length < 1000) break;
  }

  return [...best.values()].sort((x, y) => y.gust - x.gust);
}

/** Maximálny náraz každej stanice za posledných `minutes` minút (1-minútové dáta SHMÚ). */
export async function fetchStationRecentGusts(minutes = 60): Promise<StationDayGust[]> {
  const nowMs = Date.now();
  const fromMs = nowMs - minutes * 60_000;
  // priečinky SHMÚ sú podľa SEČ (UTC+1)
  const sec = (ms: number) =>
    new Date(ms + 3600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const folders = [...new Set([sec(fromMs), sec(nowMs)])];
  const lists = await Promise.all(folders.map((f) => listMinuteFiles(f)));
  const files = folders
    .flatMap((folder, i) => lists[i]!.map((f) => `${folder}/${f}`))
    .filter((path) => {
      const m = decodeURIComponent(path).match(/(\d{4}-\d{2}-\d{2}) (\d{2})-(\d{2})-\d{2}\.json$/);
      if (!m) return false;
      const t = Date.parse(`${m[1]}T${m[2]}:${m[3]}:00+01:00`);
      return Number.isFinite(t) && t >= fromMs - 10 * 60_000 && t <= nowMs + 5 * 60_000;
    });
  const best = new Map<number, { gust: number; time: string; dir?: number | null }>();
  let idx = 0;
  const queue = files.slice(-70);
  const worker = async () => {
    for (;;) {
      const path = queue[idx++];
      if (!path) return;
      const res = await shmuFetch(`/${path}`);
      if (!res) continue;
      try {
        const payload = (await res.json()) as {
          data?: Array<{
            ind_kli?: number;
            minuta?: string;
            vie_max_rych?: number | null;
            vie_smer_max_rych?: number | null;
            vie_pr_smer?: number | null;
          }>;
        };
        for (const r of payload.data ?? []) {
          const gust = r.vie_max_rych;
          if (typeof r.ind_kli !== "number" || typeof gust !== "number" || !r.minuta) continue;
          if (!Number.isFinite(gust) || gust <= 0 || gust > 80) continue;
          const at = new Date(`${r.minuta}Z`).getTime();
          if (!Number.isFinite(at) || at < fromMs || at > nowMs) continue;
          const prev = best.get(r.ind_kli);
          if (prev && prev.gust >= gust) continue;
          best.set(r.ind_kli, { gust, time: new Date(at).toISOString(), dir: dirOf(r) });
        }
      } catch {
        /* poškodený súbor preskočíme */
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  // záloha: 10-minútové snímky staníc, ak minútové dáta SHMÚ nie sú dostupné
  {
    const supabase = createServerSupabaseClient();
    const rows = await allRows((from, to) =>
      supabase
        .from("station_history")
        .select("station_id, gust, wind_dir, measured_at")
        .not("gust", "is", null)
        .gte("measured_at", new Date(fromMs - 10 * 60_000).toISOString())
        .order("measured_at", { ascending: false })
        .order("station_id")
        .range(from, to),
    ).catch(() => []);
    for (const r of rows) {
      const ind = Number(String(r.station_id).replace(/\D/g, ""));
      const gust = Number(r.gust);
      if (!ind || !Number.isFinite(gust) || gust <= 0) continue;
      const prev = best.get(ind);
      if (prev && prev.gust >= gust) continue;
      best.set(ind, {
        gust,
        time: r.measured_at,
        dir: r.wind_dir == null ? null : Number(r.wind_dir),
      });
    }
  }
  return [...best.entries()]
    .map(([ind, v]) => {
      const station = SHMU_STATION_MAP[ind];
      return {
        stationId: String(ind),
        name: station?.name ?? `Stanica ${ind}`,
        lat: station?.lat ?? null,
        lon: station?.lon ?? null,
        gust: v.gust,
        time: v.time,
        windDir: v.dir ?? null,
      };
    })
    .sort((x, y) => y.gust - x.gust);
}

/** Celá hodina; úplná ostáva v zdieľanej pamäti, takže ju SHMÚ pošle len raz. */
export async function fetchGustHour(start: number): Promise<WindHourPart> {
  let partial: WindHourPart | null = null;
  // posledné súbory hodiny vychádzajú ešte asi 20 minút po jej konci
  const closed = Date.now() > start + 90 * 60_000;
  try {
    return await edgeCached(
      `wind-gust-hour:${start}`,
      closed ? 7 * 86_400_000 : 60_000,
      async () => {
        const part = await fetchWindowHour(start, start);
        if (part.complete) return part;
        partial = part;
        throw new Error("neúplná hodina");
      },
    );
  } catch {
    // neúplná hodina sa neukladá, prehliadač si ju vypýta znova
    return partial ?? { stations: [], complete: false };
  }
}

/** Najvyšší náraz staníc v hodine od `start`; merania pred `from` a chyby senzorov vynechá. */
export async function fetchWindowHour(start: number, from: number): Promise<WindHourPart> {
  const { minutes, gap } = await fetchArchiveMinutes(start, 300);
  // súbory hodiny siahajú aj za jej koniec; z 23. hodiny by sa tak dostal do dňa náraz po polnoci
  const end = Math.min(Date.now(), start + 3_600_000 - 1);
  const rows = (minutes as MinuteRow[]).filter((r) => {
    const gust = r.vie_max_rych;
    return typeof gust === "number" && gust > 0 && gust <= 80 && Date.parse(`${r.minuta}Z`) <= end;
  });
  return {
    complete: !gap,
    stations: strongestGusts(rows, Math.max(start, from)).map((g) => ({
      stationId: String(g.stationId),
      name: g.name,
      lat: g.lat,
      lon: g.lon,
      gust: g.gust,
      time: g.measuredAt,
      windDir: g.windDir ?? null,
    })),
  };
}
