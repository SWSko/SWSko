import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cached } from "@/lib/server-cache";
import { isExcludedFromNightMin, SHMU_STATIONS } from "@/lib/shmu-stations";
import { FIRST_YEAR, type ClimateDay } from "@/lib/station-climate";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";

export type StationClimate = {
  days: ClimateDay[];
  /** posledný deň overených údajov SHMÚ; novšie dni sú z nášho zberu */
  official: string | null;
};

/** Od tohto dňa ukladáme zrážky zo všetkých staníc. */
const OWN_RAIN_FROM = "2026-12-28";
const missingTable = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";
const n = (v: unknown) => (v == null ? null : Number(v));

/** Verejné: denné údaje stanice za rok a rok pred ním. */
export const getStationClimate = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({
        id: z
          .number()
          .int()
          .refine((id) => SHMU_STATIONS.some((s) => s.id === id)),
        year: z.number().int().min(FIRST_YEAR).max(2100),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<StationClimate> => {
    setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=1800");
    return cached(`station-climate:${data.id}:${data.year}`, 30 * 60_000, async () => {
      const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
      const from = `${data.year - 1}-01-01`;
      const to = `${data.year}-12-31`;
      const range = (table: string, columns: string, id: number | string) =>
        supabase
          .from(table)
          .select(columns)
          .eq("station_id", id)
          .gte("day", from)
          .lte("day", to)
          .order("day")
          .limit(1000);
      const [main, temps, log] = await Promise.all([
        range("station_climate_daily", "day, tmax, tmin, tavg, precip, sun, snow", data.id),
        range("station_daily_extremes", "day, max_temp, min_temp", data.id),
        range("station_daily_log", "day, rain", `shmu-${data.id}`).eq("country", "SK"),
      ]);
      if (main.error && !missingTable(main.error)) throw new Error(main.error.message);
      if (temps.error) throw new Error(temps.error.message);
      if (log.error) throw new Error(log.error.message);
      const rows = (r: { data: unknown }) => (r.data ?? []) as Array<Record<string, unknown>>;
      const days: ClimateDay[] = rows(main).map((r) => ({
        day: String(r["day"]),
        tmax: n(r["tmax"]),
        tmin: n(r["tmin"]),
        tavg: n(r["tavg"]),
        precip: n(r["precip"]),
        sun: n(r["sun"]),
        snow: n(r["snow"]),
      }));
      // bez údajov SHMÚ by zopár mesiacov z vlastného zberu len mýlilo
      const official = days[days.length - 1]?.day ?? null;
      if (!official) return { days: [], official: null };
      // dnešok ešte nie je celý
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
      const own = new Map<string, ClimateDay>();
      const at = (day: string) => {
        const d = own.get(day) ?? {
          day,
          tmax: null,
          tmin: null,
          tavg: null,
          precip: null,
          sun: null,
          snow: null,
        };
        own.set(day, d);
        return d;
      };
      const fresh = (r: Record<string, unknown>) =>
        String(r["day"]) > official && String(r["day"]) < today;
      for (const r of rows(temps).filter(fresh)) {
        const d = at(String(r["day"]));
        d.tmax = n(r["max_temp"]);
        d.tmin = isExcludedFromNightMin(data.id) ? null : n(r["min_temp"]);
      }
      for (const r of rows(log).filter(fresh))
        if (String(r["day"]) >= OWN_RAIN_FROM) at(String(r["day"])).precip = n(r["rain"]);
      return {
        days: [...days, ...[...own.values()].sort((a, b) => (a.day < b.day ? -1 : 1))],
        official,
      };
    });
  });
