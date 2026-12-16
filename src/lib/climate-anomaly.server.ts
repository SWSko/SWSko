import { CLIMATE_STATIONS, type ClimateRecent, type RecentStation } from "@/lib/climate-anomaly";

const CACHE_KEY = "climate-recent-v1";
const FRESH_MS = 3 * 3600_000;
const DAYS_BACK = 40;

const localDay = (offsetDays: number) =>
  new Date(Date.now() - offsetDays * 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: "Europe/Bratislava",
  });

type Daily = {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_sum: (number | null)[];
};

async function fetchReanalysis(from: string, to: string): Promise<Daily[]> {
  const url =
    "https://archive-api.open-meteo.com/v1/archive" +
    `?latitude=${CLIMATE_STATIONS.map((s) => s.lat).join(",")}` +
    `&longitude=${CLIMATE_STATIONS.map((s) => s.lon).join(",")}` +
    `&start_date=${from}&end_date=${to}` +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Europe%2FBerlin";
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`Open-Meteo archive ${res.status}`);
  const json = (await res.json()) as { daily: Daily } | { daily: Daily }[];
  const list = Array.isArray(json) ? json : [json];
  if (list.length !== CLIMATE_STATIONS.length)
    throw new Error("Open-Meteo archive: unexpected station count");
  return list.map((entry) => entry.daily);
}

async function build(): Promise<ClimateRecent> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const from = localDay(DAYS_BACK);
  const to = localDay(1);
  const [daily, obs] = await Promise.all([
    fetchReanalysis(from, to),
    supabaseAdmin
      .from("station_daily_extremes")
      .select("day, station_id, max_temp, min_temp")
      .in(
        "station_id",
        CLIMATE_STATIONS.map((s) => s.id),
      )
      .gte("day", from)
      .lte("day", to)
      .order("day")
      .limit(1000),
  ]);
  if (obs.error) throw new Error(obs.error.message);

  let days = daily[0]?.time ?? [];
  // Posledné dni reanalýzy môžu ešte chýbať – neúplný koniec odrežeme.
  const hasData = (i: number) => daily.some((d) => d.temperature_2m_max[i] != null);
  let end = days.length;
  while (end > 0 && !hasData(end - 1)) end--;
  days = days.slice(0, end);

  const measured = new Map<string, { max: number | null; min: number | null }>();
  for (const row of obs.data ?? []) {
    measured.set(`${row.station_id}:${row.day}`, {
      max: row.max_temp == null ? null : Number(row.max_temp),
      min: row.min_temp == null ? null : Number(row.min_temp),
    });
  }

  const stations: RecentStation[] = CLIMATE_STATIONS.map((s, i) => {
    const d = daily[i]!;
    return {
      id: s.id,
      tx: d.temperature_2m_max.slice(0, end),
      tn: d.temperature_2m_min.slice(0, end),
      p: d.precipitation_sum.slice(0, end),
      obsTx: days.map((day) => measured.get(`${s.id}:${day}`)?.max ?? null),
      obsTn: days.map((day) => measured.get(`${s.id}:${day}`)?.min ?? null),
    };
  });
  return { days, stations, fetchedAt: new Date().toISOString() };
}

function isRecent(value: unknown): value is ClimateRecent {
  const v = value as Partial<ClimateRecent> | null;
  return !!v && Array.isArray(v.days) && v.days.length > 0 && Array.isArray(v.stations);
}

/** Posledných ~40 dní pre referenčné stanice, zdieľaná cache na 3 hodiny. */
export async function loadClimateRecent(): Promise<ClimateRecent> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin
    .from("weather_data_cache")
    .select("payload,fetched_at")
    .eq("cache_key", CACHE_KEY)
    .maybeSingle();
  const cached = row && isRecent(row.payload) ? (row.payload as ClimateRecent) : null;
  const age = row ? Date.now() - new Date(row.fetched_at).getTime() : Number.POSITIVE_INFINITY;
  // Po polnoci pribudne nový ukončený deň – staršiu cache vtedy obnovíme skôr.
  const hasYesterday = cached?.days[cached.days.length - 1] === localDay(1);
  if (cached && age < (hasYesterday ? FRESH_MS : 30 * 60_000)) return cached;

  try {
    const fresh = await build();
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("weather_data_cache")
      .upsert({ cache_key: CACHE_KEY, payload: fresh as never, fetched_at: now, updated_at: now });
    if (error) console.error("Climate cache write failed", error.message);
    return fresh;
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
}
