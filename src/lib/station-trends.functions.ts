import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";

/** Zmena teploty za poslednú hodinu pre jednotlivé stanice (id -> °C). */
export type StationTrends = Record<string, number>;

const MIN_GAP_MIN = 40;
const MAX_GAP_MIN = 100;

/**
 * Porovná posledné meranie každej stanice s meraním spred zhruba hodiny
 * a vráti rozdiel v °C. Stanice bez použiteľného páru meraní sa vynechajú.
 */
export const getStationTrends = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationTrends> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    return cached("station-trends", 3 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const since = new Date(Date.now() - 150 * 60_000).toISOString();
      const { data: rows, error } = await supabase
        .from("station_history")
        .select("station_id, measured_at, temp")
        .gte("measured_at", since)
        .not("temp", "is", null)
        .order("measured_at", { ascending: true })
        .limit(20000);
      if (error || !rows?.length) return {};

      const byStation = new Map<string, { t: number; temp: number }[]>();
      for (const r of rows) {
        const id = r.station_id as string;
        const t = new Date(r.measured_at as string).getTime();
        const temp = Number(r.temp);
        if (!Number.isFinite(t) || !Number.isFinite(temp)) continue;
        const list = byStation.get(id);
        if (list) list.push({ t, temp });
        else byStation.set(id, [{ t, temp }]);
      }

      const out: StationTrends = {};
      for (const [id, list] of byStation) {
        const last = list[list.length - 1];
        if (!last || list.length < 2) continue;
        let ref: { t: number; temp: number } | null = null;
        let bestDiff = Infinity;
        for (const p of list) {
          const gap = (last.t - p.t) / 60_000;
          if (gap < MIN_GAP_MIN || gap > MAX_GAP_MIN) continue;
          const diff = Math.abs(gap - 60);
          if (diff < bestDiff) {
            bestDiff = diff;
            ref = p;
          }
        }
        if (!ref) continue;
        out[id] = Math.round((last.temp - ref.temp) * 10) / 10;
      }
      return out;
    });
  },
);
