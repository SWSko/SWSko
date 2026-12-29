import type { SupabaseClient } from "@supabase/supabase-js";
import { SHMU_STATION_MAP, isExcludedFromTemp, isPlausibleTemp } from "@/lib/shmu-stations";
import { allRows } from "@/lib/all-rows";
import { listShmuFiles, shmuFetch } from "@/lib/shmu-files.server";
import { dropSpikes } from "@/lib/temp-quality";

type StationExtreme = {
  day: string;
  station_id: number;
  station_name: string;
  lat: number;
  lon: number;
  max_temp: number | null;
  max_time: string | null;
  min_temp: number | null;
  min_time: string | null;
  updated_at: string;
};

/**
 * Prepočíta denné maximum a minimum teploty pre každú meteostanicu
 * za jeden konkrétny deň (celý kalendárny deň) a uloží ich do databázy.
 */
export async function updateStationDailyExtremes(
  supabase: SupabaseClient,
  isoDay: string,
): Promise<{ day: string; stations: number; files: number }> {
  const folder = isoDay.replaceAll("-", "");
  // Každý súbor: niektoré obsahujú len pár staníc, takže vynechanie susedného
  // súboru by stanici z denného maxima a minima vypustilo celé minúty meraní.
  const files = await listShmuFiles(folder);
  if (!files.length) return { day: isoDay, stations: 0, files: 0 };

  const acc = new Map<number, StationExtreme>();

  for (let i = 0; i < files.length; i += 6) {
    const batch = files.slice(i, i + 6);
    const payloads = await Promise.all(
      batch.map(async (file) => {
        const res = await shmuFetch(`/${folder}/${file}`);
        if (!res) return null;
        try {
          return (await res.json()) as {
            data?: Array<{ ind_kli?: number; minuta?: string; t?: number | null }>;
          };
        } catch {
          return null;
        }
      }),
    );
    for (const payload of payloads) {
      for (const r of dropSpikes(payload?.data ?? [])) {
        if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
        const station = SHMU_STATION_MAP[r.ind_kli];
        if (!station) continue;
        if (!isPlausibleTemp(r.t, station.name)) continue;
        if (isExcludedFromTemp(station.name)) continue;
        // SHMÚ uvádza čas merania (minuta) v UTC
        const time = `${r.minuta}Z`;
        const cur = acc.get(station.id);
        if (!cur) {
          acc.set(station.id, {
            day: isoDay,
            station_id: station.id,
            station_name: station.name,
            lat: station.lat,
            lon: station.lon,
            max_temp: r.t,
            max_time: time,
            min_temp: r.t,
            min_time: time,
            updated_at: new Date().toISOString(),
          });
          continue;
        }
        if (cur.max_temp == null || r.t > cur.max_temp) {
          cur.max_temp = r.t;
          cur.max_time = time;
        }
        if (cur.min_temp == null || r.t < cur.min_temp) {
          cur.min_temp = r.t;
          cur.min_time = time;
        }
      }
    }
  }

  const rows = [...acc.values()];
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase
      .from("station_daily_extremes")
      .upsert(rows.slice(i, i + 200), { onConflict: "day,station_id" });
    if (error) throw error;
  }

  return { day: isoDay, stations: rows.length, files: files.length };
}

/** Archív SHMÚ (1-min dáta) siaha približne 31 dní dozadu. */
const MAX_DAYS_BACK = 31;
/** Koľko dní spracujeme v jednom behu (limit externých volaní). */
const MAX_DAYS_PER_RUN = 2;

function skDayIso(offsetDays: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + offsetDays * 86_400_000));
}

/** Od tejto hodiny má byť včerajšok hotový; plánovač ho počíta krátko po polnoci. */
const CATCH_UP_HOUR = 3;

/** Včerajší dátum, ak nočné spustenie neprebehlo a extrémy staníc treba dopočítať; inak null. */
export async function missedExtremesDay(
  supabase: SupabaseClient,
  hour: number,
): Promise<string | null> {
  if (hour < CATCH_UP_HOUR) return null;
  const yesterday = skDayIso(-1);
  const { data, error } = await supabase
    .from("station_daily_extremes")
    .select("day")
    .eq("day", yesterday)
    .limit(1);
  if (error) throw error;
  return data?.length ? null : yesterday;
}

/**
 * Doplní chýbajúce dni v tabuľke denných extrémov staníc.
 * Vždy prepočíta aj včerajšok (posledný uzavretý deň).
 */
export async function backfillStationDailyExtremes(
  supabase: SupabaseClient,
): Promise<{ days: string[] }> {
  const data = await allRows<{ day: string }>((from, to) =>
    supabase
      .from("station_daily_extremes")
      .select("day")
      .gte("day", skDayIso(-MAX_DAYS_BACK - 1))
      .order("day")
      .order("station_id")
      .range(from, to),
  );
  const have = new Set(data.map((r) => r.day));

  const yesterday = skDayIso(-1);
  const todo: string[] = [];
  if (!have.has(yesterday)) todo.push(yesterday);
  for (let offset = -2; offset >= -MAX_DAYS_BACK; offset--) {
    if (todo.length >= MAX_DAYS_PER_RUN) break;
    const iso = skDayIso(offset);
    if (!have.has(iso)) todo.push(iso);
  }

  const days: string[] = [];
  for (const iso of todo.slice(0, MAX_DAYS_PER_RUN)) {
    const res = await updateStationDailyExtremes(supabase, iso);
    if (res.stations > 0) days.push(iso);
  }
  return { days };
}
