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
  if (!a || !b) return [];
  const days: string[] = [];
  for (let t = new Date(a).getTime(); t <= new Date(b).getTime() + 3600_000; t += 3600_000) {
    const key = localDayKey(new Date(t));
    if (!days.includes(key)) days.push(key);
  }
  return days.reverse();
}

/** Maximálny náraz vetra každej stanice v zadaný deň. */
export async function fetchStationDayGusts(day: string): Promise<StationDayGust[]> {
  const supabase = createServerSupabaseClient();
  const { from, to } = dayRange(day);
  const best = new Map<string, StationDayGust>();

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
      const gust = Number(r.gust);
      if (!Number.isFinite(gust) || gust <= 0) continue;
      const prev = best.get(r.station_id);
      if (prev && prev.gust >= gust) continue;
      const numeric = Number(String(r.station_id).replace(/\D/g, ""));
      const station = SHMU_STATION_MAP[numeric];
      best.set(r.station_id, {
        stationId: r.station_id,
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
