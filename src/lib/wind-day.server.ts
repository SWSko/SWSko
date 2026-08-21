import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { tzOffsetMs } from "@/lib/temp-window.server";

export type StationDayGust = {
  stationId: string;
  name: string;
  lat: number | null;
  lon: number | null;
  gust: number;
  time: string;
};

const TZ = "Europe/Bratislava";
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

/**
 * Denné maximá nárazov priamo zo SHMÚ 1-minútových meraní.
 * Snímky v histórii staníc sú len 10-minútové, preto skutočné špičky často unikli.
 */
async function fetchShmuDayGusts(day: string): Promise<Map<number, { gust: number; time: string }>> {
  // SHMÚ archivuje priečinky podľa SEČ, lokálny deň (SELČ) preto presahuje do
  // susedných priečinkov — načítame predchádzajúci aj nasledujúci deň a merania
  // prefiltrujeme podľa skutočného lokálneho dňa.
  const dayMs = Date.parse(`${day}T12:00:00Z`);
  const folders = [-1, 0, 1].map((off) =>
    localDayKey(new Date(dayMs + off * 86_400_000)).replaceAll("-", ""),
  );
  const lists = await Promise.all(folders.map((f) => listMinuteFiles(f)));
  const files = folders.flatMap((folder, i) => lists[i]!.map((f) => `${folder}/${f}`));
  const best = new Map<number, { gust: number; time: string }>();
  const nowMs = Date.now();
  const isToday = day === localDayKey(new Date(nowMs));
  if (!files.length) return best;

  const CONCURRENCY = 8;
  let index = 0;
  const worker = async () => {
    for (;;) {
      const i = index++;
      if (i >= files.length) return;
      const res = await shmuFetch(`/${files[i]}`);
      if (!res) continue;
      let payload: {
        data?: Array<{ ind_kli?: number; minuta?: string; vie_max_rych?: number | null }>;
      };
      try {
        payload = await res.json();
      } catch {
        continue;
      }
      for (const r of payload.data ?? []) {
        const gust = r.vie_max_rych;
        if (typeof r.ind_kli !== "number" || typeof gust !== "number" || !r.minuta) continue;
        if (!Number.isFinite(gust) || gust <= 0) continue;
        const prev = best.get(r.ind_kli);
        if (prev && prev.gust >= gust) continue;
        // SHMÚ uvádza čas v SEČ (UTC+1) po celý rok
        const at = new Date(`${r.minuta}+01:00`);
        if (Number.isNaN(at.getTime()) || localDayKey(at) !== day) continue;
        // Priečinok môže vopred obsahovať súhrnné hodnoty s časom, ktorý dnes
        // ešte nenastal. Do priebežných denných maxím patria iba minulé merania.
        if (isToday && at.getTime() > nowMs) continue;
        best.set(r.ind_kli, { gust, time: at.toISOString() });
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return best;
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
    for (let t = new Date(a).getTime(); t <= new Date(b).getTime() + 3600_000; t += 3600_000) {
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

/** Maximálny náraz vetra každej stanice v zadaný deň. */
export async function fetchStationDayGusts(day: string): Promise<StationDayGust[]> {
  const supabase = createServerSupabaseClient();
  const { from, to } = dayRange(day);
  const best = new Map<string, StationDayGust>();
  const nowMs = Date.now();
  const isToday = day === localDayKey(new Date(nowMs));

  // 1) primárny zdroj: 1-minútové merania SHMÚ (skutočné špičky, všetky stanice)
  const shmu = await fetchShmuDayGusts(day);
  for (const [ind, v] of shmu) {
    const station = SHMU_STATION_MAP[ind];
    best.set(String(ind), {
      stationId: String(ind),
      name: station?.name ?? `Stanica ${ind}`,
      lat: station?.lat ?? null,
      lon: station?.lon ?? null,
      gust: v.gust,
      time: v.time,
    });
  }

  for (let page = 0; page < 40; page += 1) {
    const { data, error } = await supabase
      .from("station_history")
      .select("station_id, station_name, gust, measured_at")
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
      });
    }
    if (rows.length < 1000) break;
  }

  return [...best.values()].sort((x, y) => y.gust - x.gust);
}
