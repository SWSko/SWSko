import { createServerFn } from "@tanstack/react-start";
import { createServerSupabaseClient } from "./supabase-helpers";
import { WIND_WINDOW_MS } from "./wind-constants";

export type WindGust = {
  id: string;
  stationId: number;
  name: string;
  lat: number;
  lon: number;
  okres: string | null;
  gust: number;
  measuredAt: string;
};

/** Verejné čítanie nameraných nárazov vetra za poslednú hodinu. */
export const listRecentGusts = createServerFn({ method: "GET" }).handler(
  async (): Promise<WindGust[]> => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - WIND_WINDOW_MS).toISOString();
    const { data, error } = await supabase
      .from("wind_gusts")
      .select("id, station_id, station_name, lat, lon, okres, gust, measured_at")
      .gte("measured_at", since)
      .order("gust", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      stationId: row.station_id,
      name: row.station_name,
      lat: Number(row.lat),
      lon: Number(row.lon),
      okres: row.okres,
      gust: Number(row.gust),
      measuredAt: row.measured_at,
    }));
  },
);
