import type { SupabaseClient } from "@supabase/supabase-js";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { bratislavaDay, bratislavaMidnight } from "@/lib/forecast-eval";
import {
  addDays,
  buildWeatherDays,
  dayReasons,
  type WeatherDay,
  type WeatherDayInput,
} from "@/lib/weather-days";

/** Tabuľka zatiaľ nie je v generovaných typoch databázy. */
type Admin = SupabaseClient;

/** Najnovšie dni sa prepočítajú pri každom behu – merania a hlásenia ešte pribúdajú. */
const FRESH_DAYS = 3;
const WINDOW = 8;
const WINDOWS_PER_RUN = 2;
/** Archív hlásení drží 30 dní; rezerva, aby sa neúplný deň netváril ako pokojný. */
const REPORT_DAYS = 28;
const PAGE = 1000;

async function pages<T>(
  load: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await load(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

async function buildRange(supabase: Admin, from: string, to: string, today: string) {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const names = DISTRICT_CENTERS.map((d) => d.name);
  const reportsSince = addDays(today, -REPORT_DAYS);
  const [lightning, temps, observations, log, reports] = await Promise.all([
    pages<WeatherDayInput["lightning"][number]>((a, b) =>
      supabase
        .from("lightning_daily")
        .select("day, okres, strikes")
        .gte("day", from)
        .lte("day", to)
        .in("okres", names)
        .order("day")
        .order("okres")
        .range(a, b),
    ),
    pages<WeatherDayInput["temps"][number]>((a, b) =>
      supabase
        .from("station_daily_extremes")
        .select("day, station_name, max_temp, min_temp")
        .gte("day", from)
        .lte("day", to)
        .order("day")
        .order("station_id")
        .range(a, b),
    ),
    pages<WeatherDayInput["observations"][number]>((a, b) =>
      supabase
        .from("forecast_eval_observations")
        .select("target_date, station_name, precip, gust")
        .gte("target_date", from)
        .lte("target_date", to)
        .order("target_date")
        .order("station_id")
        .range(a, b),
    ),
    // všetky stanice (od 28. 12. 2026) – aby súhrn sedel s mapou dňa
    pages<{ day: string; station_name: string; rain: number | null; max_gust: number | null }>(
      (a, b) =>
        supabase
          .from("station_daily_log")
          .select("day, station_name, rain, max_gust")
          .eq("country", "SK")
          .gte("day", from)
          .lte("day", to)
          .order("day")
          .order("station_id")
          .range(a, b),
    ),
    to < reportsSince
      ? Promise.resolve([])
      : pages<{ typ_javu: string; created_at: string }>((a, b) =>
          supabase
            .from("reports_archive")
            .select("typ_javu, created_at")
            .eq("country", "SK")
            .eq("is_auto", false)
            .gte("created_at", bratislavaMidnight(from).toISOString())
            .lt("created_at", bratislavaMidnight(addDays(to, 1)).toISOString())
            .order("created_at")
            .order("id")
            .range(a, b),
        ),
  ]);
  return buildWeatherDays(days, {
    lightning,
    temps,
    observations: [
      ...observations,
      ...log.map((r) => ({
        target_date: r.day,
        station_name: r.station_name,
        precip: r.rain,
        gust: r.max_gust == null ? null : Math.round(Number(r.max_gust) * 3.6),
      })),
    ],
    reports: reports.map((r) => ({ day: bratislavaDay(new Date(r.created_at)), typ: r.typ_javu })),
    reportsSince,
  });
}

async function store(supabase: Admin, days: WeatherDay[]) {
  const { error } = await supabase.from("weather_days").upsert(
    days.map((d) => ({
      day: d.day,
      data: d,
      significant: dayReasons(d).length > 0,
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "day" },
  );
  if (error) throw error;
}

const firstDay = async (supabase: Admin, table: string): Promise<string | null> => {
  const { data, error } = await supabase
    .from(table)
    .select("day")
    .order("day")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? String((data as { day: string }).day) : null;
};

/** Uloží súhrny posledných dní a postupne doplní staršie, kým siahajú denné údaje. */
export async function updateWeatherDays(
  supabase: Admin,
  now = new Date(),
): Promise<Record<string, unknown>> {
  const today = bratislavaDay(now);
  const oldestStored = await firstDay(supabase, "weather_days");
  const fresh = await buildRange(supabase, addDays(today, -FRESH_DAYS), addDays(today, -1), today);
  await store(supabase, fresh);

  const [lightning, extremes] = await Promise.all([
    firstDay(supabase, "lightning_daily"),
    firstDay(supabase, "station_daily_extremes"),
  ]);
  const start = [lightning, extremes].filter((d): d is string => !!d).sort()[0];
  let oldest = [oldestStored ?? today, addDays(today, -FRESH_DAYS)].sort()[0]!;
  let backfilled = 0;
  for (let i = 0; start && i < WINDOWS_PER_RUN && oldest > start; i++) {
    const to = addDays(oldest, -1);
    const from = [addDays(oldest, -WINDOW), start].sort()[1]!;
    const days = await buildRange(supabase, from, to, today);
    await store(supabase, days);
    backfilled += days.length;
    oldest = from;
  }
  return { fresh: fresh.length, backfilled };
}
