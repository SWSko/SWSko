import type { CountryCode } from "@/lib/countries";
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

const pointSchema = z.object({
  measured_at: z.string(),
  temp: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  wind: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  gust: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
});

export type StationHistoryPoint = z.infer<typeof pointSchema>;

const countrySchema = z.enum(["SK", "CZ", "AT", "PL", "HU"]).default("SK");

/** Tabuľka histórie podľa krajiny. */
function historyTable(
  country: CountryCode,
):
  | "station_history"
  | "cz_station_history"
  | "at_station_history"
  | "pl_station_history"
  | "hu_station_history" {
  if (country === "CZ") return "cz_station_history";
  if (country === "AT") return "at_station_history";
  if (country === "PL") return "pl_station_history";
  if (country === "HU") return "hu_station_history";
  return "station_history";
}

/** Priebeh teploty a vetra jednej stanice za posledných 24 hodín. */
export const getStationHistory = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z.object({ stationId: z.string().max(40), country: countrySchema }).parse(input),
  )
  .handler(async ({ data }): Promise<StationHistoryPoint[]> => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data: rows, error } = await supabase
      .from(historyTable(data.country))
      .select("measured_at, temp, wind, gust")
      .eq("station_id", data.stationId)
      .gte("measured_at", since)
      .order("measured_at", { ascending: true })
      .limit(200);
    if (error) throw error;
    return z.array(pointSchema).parse(rows ?? []);
  });

export type StationDailyRow = {
  day: string;
  minTemp: number | null;
  maxTemp: number | null;
  maxGust: number | null;
};

/**
 * Denné záznamy stanice za posledných 7 dní — minimum, maximum a najsilnejší
 * náraz vetra.
 */
export const getStationDailyLog = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({
        stationId: z.string().max(40),
        country: countrySchema,
        timeZone: z.string().max(60).default("Europe/Bratislava"),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<StationDailyRow[]> => {
    const supabase = createServerSupabaseClient();
    // trvalý denný záznam (migrácia 0028, vo vygenerovaných typoch ešte nie je)
    const log = await (supabase as unknown as SupabaseClient)
      .from("station_daily_log")
      .select("day, min_temp, max_temp, max_gust")
      .eq("country", data.country)
      .eq("station_id", data.stationId)
      .order("day", { ascending: false })
      .limit(7);
    if (!log.error && log.data?.length) {
      const n = (v: unknown) => (v == null ? null : Number(v));
      return log.data.map((r) => ({
        day: r.day as string,
        minTemp: n(r.min_temp),
        maxTemp: n(r.max_temp),
        maxGust: n(r.max_gust),
      }));
    }
    // kým záznam neexistuje, počítame z podrobnej histórie (48 hodín)
    const since = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
    const { data: rows, error } = await supabase
      .from(historyTable(data.country))
      .select("measured_at, temp, gust")
      .eq("station_id", data.stationId)
      .gte("measured_at", since)
      .order("measured_at", { ascending: false })
      .limit(2000);
    if (error) throw error;

    const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: data.timeZone });
    const byDay = new Map<string, StationDailyRow>();
    for (const row of rows ?? []) {
      const day = fmt.format(new Date(row.measured_at as string));
      const cur = byDay.get(day) ?? { day, minTemp: null, maxTemp: null, maxGust: null };
      const t = row.temp == null ? null : Number(row.temp);
      const g = row.gust == null ? null : Number(row.gust);
      if (t != null && Number.isFinite(t)) {
        cur.minTemp = cur.minTemp == null ? t : Math.min(cur.minTemp, t);
        cur.maxTemp = cur.maxTemp == null ? t : Math.max(cur.maxTemp, t);
      }
      if (g != null && Number.isFinite(g)) {
        cur.maxGust = cur.maxGust == null ? g : Math.max(cur.maxGust, g);
      }
      byDay.set(day, cur);
    }
    return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 7);
  });
