import type { SupabaseClient } from "@supabase/supabase-js";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";

/** Koľko dní podrobnej histórie meraní držíme (graf potrebuje 24 h). */
const HISTORY_RETENTION_DAYS = 14;

type RecordRow = {
  station_id: string;
  station_name: string;
  max_temp: number | null;
  max_temp_at: string | null;
  min_temp: number | null;
  min_temp_at: string | null;
  max_gust: number | null;
  max_gust_at: string | null;
  max_rain_day: number | null;
  max_rain_date: string | null;
  since_day: string | null;
  updated_at: string;
};

function emptyRow(stationId: string, name: string): RecordRow {
  return {
    station_id: stationId,
    station_name: name,
    max_temp: null,
    max_temp_at: null,
    min_temp: null,
    min_temp_at: null,
    max_gust: null,
    max_gust_at: null,
    max_rain_day: null,
    max_rain_date: null,
    since_day: null,
    updated_at: new Date().toISOString(),
  };
}

function skDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/**
 * Prepočíta rekordy jednotlivých staníc (teplotné extrémy, najsilnejší náraz
 * vetra, najvyšší denný úhrn zrážok) a zároveň odstráni starú podrobnú históriu.
 */
export async function rebuildStationRecords(
  supabase: SupabaseClient,
): Promise<{ stations: number; pruned: boolean }> {
  const rows = new Map<string, RecordRow>();

  const ensure = (stationId: string, name: string): RecordRow => {
    let row = rows.get(stationId);
    if (!row) {
      row = emptyRow(stationId, name);
      rows.set(stationId, row);
    }
    if (name) row.station_name = name;
    return row;
  };

  // 1) Teplotné rekordy z denných extrémov staníc
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("station_daily_extremes")
      .select("day, station_id, station_name, max_temp, max_time, min_temp, min_time")
      .range(from, from + 999);
    if (!data?.length) break;
    for (const r of data) {
      const ind = r.station_id as number;
      const meta = SHMU_STATION_MAP[ind];
      const row = ensure(`shmu-${ind}`, (r.station_name as string) ?? meta?.name ?? `#${ind}`);
      const day = r.day as string;
      if (!row.since_day || day < row.since_day) row.since_day = day;
      const maxTemp = r.max_temp == null ? null : Number(r.max_temp);
      if (maxTemp != null && (row.max_temp == null || maxTemp > row.max_temp)) {
        row.max_temp = maxTemp;
        row.max_temp_at = (r.max_time as string | null) ?? null;
      }
      const minTemp = r.min_temp == null ? null : Number(r.min_temp);
      if (minTemp != null && (row.min_temp == null || minTemp < row.min_temp)) {
        row.min_temp = minTemp;
        row.min_temp_at = (r.min_time as string | null) ?? null;
      }
    }
    if (data.length < 1000) break;
  }

  // 2) Vietor a zrážky z podrobnej histórie meraní
  const rainByDay = new Map<string, Map<string, number>>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("station_history")
      .select("station_id, station_name, measured_at, gust, rain")
      .range(from, from + 999);
    if (!data?.length) break;
    for (const r of data) {
      const stationId = r.station_id as string;
      const row = ensure(stationId, r.station_name as string);
      const at = r.measured_at as string;
      const day = skDay(at);
      if (!row.since_day || day < row.since_day) row.since_day = day;
      const gust = r.gust == null ? null : Number(r.gust);
      if (gust != null && (row.max_gust == null || gust > row.max_gust)) {
        row.max_gust = gust;
        row.max_gust_at = at;
      }
      const rain = r.rain == null ? null : Number(r.rain);
      if (rain != null && rain > 0) {
        let perDay = rainByDay.get(stationId);
        if (!perDay) {
          perDay = new Map();
          rainByDay.set(stationId, perDay);
        }
        perDay.set(day, (perDay.get(day) ?? 0) + rain);
      }
    }
    if (data.length < 1000) break;
  }

  // 3) Najvyšší denný úhrn zrážok (nové rekordy nikdy neznižujeme)
  const { data: existing } = await supabase
    .from("station_records")
    .select("station_id, max_rain_day, max_rain_date, since_day");
  const prev = new Map((existing ?? []).map((r) => [r.station_id as string, r]));

  for (const [stationId, perDay] of rainByDay) {
    const row = rows.get(stationId);
    if (!row) continue;
    for (const [day, total] of perDay) {
      if (row.max_rain_day == null || total > row.max_rain_day) {
        row.max_rain_day = Math.round(total * 10) / 10;
        row.max_rain_date = day;
      }
    }
  }

  for (const row of rows.values()) {
    const old = prev.get(row.station_id);
    if (!old) continue;
    const oldRain = old.max_rain_day == null ? null : Number(old.max_rain_day);
    if (oldRain != null && (row.max_rain_day == null || oldRain > row.max_rain_day)) {
      row.max_rain_day = oldRain;
      row.max_rain_date = (old.max_rain_date as string | null) ?? null;
    }
    const oldSince = old.since_day as string | null;
    if (oldSince && (!row.since_day || oldSince < row.since_day)) row.since_day = oldSince;
  }

  const list = [...rows.values()];
  for (let i = 0; i < list.length; i += 200) {
    const { error } = await supabase
      .from("station_records")
      .upsert(list.slice(i, i + 200), { onConflict: "station_id" });
    if (error) throw error;
  }

  // 4) Vyčistenie starej podrobnej histórie
  const cutoff = new Date(Date.now() - HISTORY_RETENTION_DAYS * 86_400_000).toISOString();
  const { error: pruneError } = await supabase
    .from("station_history")
    .delete()
    .lt("measured_at", cutoff);

  return { stations: list.length, pruned: !pruneError };
}
