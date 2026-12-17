import { createServerFn } from "@tanstack/react-start";
import { SNOW_JAV } from "./snow";
import { activeReportsFilter } from "./report-validity";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";
import { WIND_WINDOW_MS } from "./wind-constants";
import { OKRES_NEIGHBORS } from "./okres-neighbors";
import { SHMU_STATIONS } from "./shmu-stations";
import { DISTRICT_CENTERS } from "./district-centers";

export type MyWeather = {
  okres: string;
  /** ťažisko okresu, aby si klient vedel nájsť najbližšiu stanicu */
  center: { lat: number; lon: number } | null;
  strikesHome: number;
  strikesNear: number;
  gust: { gust: number; station: string; measuredAt: string } | null;
  reportCount: number;
  lastReport: { typ: string; lokalita: string; createdAt: string } | null;
};

const inputSchema = z.object({ okres: z.string().trim().min(1).max(80) });

/**
 * Zhrnutie situácie v jednom okrese: blesky, nárazy vetra a aktívne hlásenia.
 * Číta iba verejné dáta, žiadne osobné údaje sa nevracajú.
 */
export const getMyWeather = createServerFn({ method: "GET" })
  .validator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<MyWeather> => {
    const okres = data.okres;
    const neighbors = OKRES_NEIGHBORS[okres] ?? [];
    const supabase = createServerSupabaseClient();
    const now = Date.now();

    const [strikes, gusts, reports, center] = await Promise.all([
      supabase
        .from("lightning_strikes")
        .select("okres")
        .gte("struck_at", new Date(now - LIGHTNING_WINDOW_MS).toISOString())
        .in("okres", [okres, ...neighbors])
        .limit(3000),
      supabase
        .from("wind_gusts")
        .select("station_name, gust, measured_at")
        .gte("measured_at", new Date(now - WIND_WINDOW_MS).toISOString())
        .eq("okres", okres)
        .order("gust", { ascending: false })
        .limit(1),
      supabase
        .from("reports")
        .select("typ_javu, lokalita, created_at")
        .neq("typ_javu", SNOW_JAV)
        .or(activeReportsFilter(now))
        .eq("okres", okres)
        .order("created_at", { ascending: false })
        .limit(50),
      okresCenter(okres),
    ]);

    let strikesHome = 0;
    let strikesNear = 0;
    for (const row of strikes.data ?? []) {
      if (row.okres === okres) strikesHome += 1;
      else strikesNear += 1;
    }

    let gustRow = (gusts.data ?? [])[0];
    // Tabuľka wind_gusts obsahuje len silné nárazy (od 15 m/s). Keď v okrese
    // žiadny nebol, ukážeme reálne nameraný najsilnejší náraz zo staníc okresu.
    if (!gustRow) {
      const names = stationsInOkres(okres);
      if (names.length) {
        const { data } = await supabase
          .from("station_history")
          .select("station_name, gust, measured_at")
          .gte("measured_at", new Date(now - WIND_WINDOW_MS).toISOString())
          .in("station_name", names)
          .not("gust", "is", null)
          .order("gust", { ascending: false })
          .limit(1);
        const row = (data ?? [])[0];
        if (row) {
          gustRow = {
            station_name: row.station_name as string,
            gust: row.gust as number,
            measured_at: row.measured_at as string,
          };
        }
      }
    }
    const reportRows = reports.data ?? [];
    const last = reportRows[0];

    return {
      okres,
      center,
      strikesHome,
      strikesNear,
      gust: gustRow
        ? {
            gust: Number(gustRow.gust),
            station: gustRow.station_name,
            measuredAt: gustRow.measured_at,
          }
        : null,
      reportCount: reportRows.length,
      lastReport: last
        ? { typ: last.typ_javu, lokalita: last.lokalita, createdAt: last.created_at }
        : null,
    };
  });

/** Stanice, ktoré patria k danému okresu (podľa najbližšieho ťažiska okresu). */
function stationsInOkres(okres: string): string[] {
  const out: string[] = [];
  for (const s of SHMU_STATIONS) {
    let best: { name: string; d: number } | null = null;
    for (const c of DISTRICT_CENTERS) {
      const dLat = (s.lat - c.lat) * 111;
      const dLon = (s.lon - c.lon) * 111 * Math.cos((c.lat * Math.PI) / 180);
      const d = Math.hypot(dLat, dLon);
      if (!best || d < best.d) best = { name: c.name, d };
    }
    if (best?.name === okres) out.push(s.name);
  }
  return out;
}

/** Ťažisko okresu z hraníc okresov (načítané a cachované na serveri). */
async function okresCenter(okres: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const { loadDistricts } = await import("./lightning.server");
    const origin = new URL(getRequest().url).origin;
    const features = await loadDistricts(origin);
    const f = features.find((x) => x.properties?.name === okres);
    if (!f?.geometry) return null;
    const rings =
      f.geometry.type === "Polygon"
        ? [(f.geometry.coordinates as number[][][])[0]]
        : (f.geometry.coordinates as number[][][][]).map((p) => p[0]);
    let lat = 0;
    let lon = 0;
    let n = 0;
    for (const ring of rings) {
      for (const [x, y] of ring) {
        lon += x;
        lat += y;
        n += 1;
      }
    }
    return n ? { lat: lat / n, lon: lon / n } : null;
  } catch {
    return null;
  }
}
