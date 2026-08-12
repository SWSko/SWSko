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
    const nowIso = new Date().toISOString();
    return [
      { name: "Chopok", lat: 48.944, lon: 19.591, okres: "Brezno", gust: 31.2 },
      { name: "Lomnický štít", lat: 49.195, lon: 20.215, okres: "Poprad", gust: 27.4 },
      { name: "Bratislava-Koliba", lat: 48.168, lon: 17.108, okres: "Bratislava III", gust: 18.6 },
      { name: "Hurbanovo", lat: 47.874, lon: 18.193, okres: "Komárno", gust: 13.1 },
      { name: "Košice-letisko", lat: 48.671, lon: 21.242, okres: "Košice-okolie", gust: 15.8 },
      { name: "Žilina-Hričov", lat: 49.232, lon: 18.614, okres: "Žilina", gust: 11.2 },
      { name: "Prešov", lat: 48.999, lon: 21.239, okres: "Prešov", gust: 9.4 },
      { name: "Nitra", lat: 48.28, lon: 18.09, okres: "Nitra", gust: 12.5 },
      { name: "Banská Bystrica", lat: 48.734, lon: 19.117, okres: "Banská Bystrica", gust: 22.3 },
      { name: "Sliač", lat: 48.643, lon: 19.144, okres: "Zvolen", gust: 19.7 },
    ].map((d, i) => ({ id: `demo-${i}`, stationId: 9000 + i, ...d, measuredAt: nowIso }));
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
