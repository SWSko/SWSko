import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { okresStation } from "./okres-stations";
import { cached } from "./server-cache";
import { createServerSupabaseClient } from "./supabase-helpers";

export type CompareDay = {
  max: number | null;
  min: number | null;
  /** najsilnejší náraz v km/h */
  gust: number | null;
  rain: number | null;
};

export type OkresCompare = {
  station: string;
  km: number;
  today: CompareDay | null;
  yesterday: CompareDay | null;
  /** priemer denných maxím a miním za posledných 30 dní pred dneškom */
  average: { max: number | null; min: number | null; days: number };
};

type LogRow = Record<"max_temp" | "min_temp" | "max_gust" | "rain", number | string | null> & {
  day: string;
};
type ExtremeRow = { max_temp: number | string | null; min_temp: number | string | null };

const num = (v: number | string | null) => (v == null ? null : Number(v));

function mean(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

export function buildCompare(
  days: { today: string; yesterday: string },
  log: LogRow[],
  extremes: ExtremeRow[],
): Pick<OkresCompare, "today" | "yesterday" | "average"> {
  const pick = (day: string): CompareDay | null => {
    const r = log.find((x) => x.day === day);
    if (!r) return null;
    const gust = num(r.max_gust);
    return {
      max: num(r.max_temp),
      min: num(r.min_temp),
      gust: gust == null ? null : Math.round(gust * 3.6),
      rain: num(r.rain),
    };
  };
  return {
    today: pick(days.today),
    yesterday: pick(days.yesterday),
    average: {
      max: mean(extremes.map((r) => num(r.max_temp))),
      min: mean(extremes.map((r) => num(r.min_temp))),
      days: extremes.length,
    },
  };
}

const skDay = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bratislava" }).format(new Date(ms));

/** Dnešok, včerajšok a 30-dňový priemer na stanici okresu; null, kým nie je denný záznam. */
export const getOkresCompare = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ okres: z.string().max(80) }).parse(input))
  .handler(async ({ data }): Promise<OkresCompare | null> => {
    const hit = okresStation(data.okres);
    if (!hit) return null;
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=600");
    return cached(`okres-compare:${data.okres}`, 5 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const now = Date.now();
      const today = skDay(now);
      // poludnie, aby zmena času neposunula deň
      const noon = Date.parse(`${today}T12:00:00Z`);
      const yesterday = skDay(noon - 86_400_000);
      const [log, extremes] = await Promise.all([
        // tabuľka z migrácie 0028 nie je vo vygenerovaných typoch
        (supabase as unknown as SupabaseClient)
          .from("station_daily_log")
          .select("day, max_temp, min_temp, max_gust, rain")
          .eq("country", "SK")
          .eq("station_id", `shmu-${hit.station.id}`)
          .gte("day", yesterday),
        supabase
          .from("station_daily_extremes")
          .select("max_temp, min_temp")
          .eq("station_id", hit.station.id)
          .gte("day", skDay(noon - 30 * 86_400_000))
          .lt("day", today),
      ]);
      if (log.error || !log.data?.length) return null;
      return {
        station: hit.station.name,
        km: hit.km,
        ...buildCompare({ today, yesterday }, log.data as LogRow[], extremes.data ?? []),
      };
    });
  });
