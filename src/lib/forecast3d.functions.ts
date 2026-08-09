import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { cached } from "./server-cache";

export type ForecastDay = {
  date: string;
  tMax: number;
  tMin: number;
  precipMm: number;
  precipProb: number | null;
  code: number;
};

const inputSchema = z.object({
  lat: z.number().min(46).max(50.5),
  lon: z.number().min(15).max(23.5),
});

/**
 * Orientačná 3-dňová predpoveď z Open-Meteo (model ICON/DWD, bez API kľúča).
 * Zdroj je verejný a nevyžaduje žiadne osobné údaje.
 */
export const getForecast3d = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<ForecastDay[]> => {
    setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=1800");
    const lat = Math.round(data.lat * 20) / 20;
    const lon = Math.round(data.lon * 20) / 20;
    return cached(`forecast3d:${lat}:${lon}`, 30 * 60_000, async () => {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
        `&timezone=Europe%2FBratislava&forecast_days=3`;
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        daily?: {
          time?: string[];
          weather_code?: number[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_sum?: number[];
          precipitation_probability_max?: Array<number | null>;
        };
      };
      const d = json.daily;
      if (!d?.time?.length) return [];
      return d.time.slice(0, 3).map((date, i) => ({
        date,
        tMax: Number(d.temperature_2m_max?.[i] ?? 0),
        tMin: Number(d.temperature_2m_min?.[i] ?? 0),
        precipMm: Number(d.precipitation_sum?.[i] ?? 0),
        precipProb: d.precipitation_probability_max?.[i] ?? null,
        code: Number(d.weather_code?.[i] ?? 0),
      }));
    });
  });
