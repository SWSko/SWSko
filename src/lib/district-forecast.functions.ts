import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { districtCenter } from "@/lib/district-centers";

export const FORECAST_MODELS = [
  { id: "icon_seamless", label: "ICON (DWD)" },
  { id: "ecmwf_ifs025", label: "ECMWF IFS" },
  { id: "gfs_seamless", label: "GFS (NOAA)" },
  { id: "meteofrance_arpege_europe", label: "ARPEGE (Météo-France)" },
  { id: "ukmo_seamless", label: "UKMO" },
  { id: "knmi_harmonie_arome_europe", label: "HARMONIE (KNMI)" },
] as const;

export type ModelDay = {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  precipProb: number | null;
  precipSum: number | null;
  windMax: number | null;
  gustMax: number | null;
  /** odhad šance na búrku 0–100 z CAPE a zrážok daného modelu */
  stormChance: number | null;
};

export type ModelForecast = { id: string; label: string; days: ModelDay[] };

export type DistrictForecast = {
  okres: string;
  dates: string[];
  models: ModelForecast[];
  /** aktualizované 3× denne (00:00, 08:00, 16:00 miestneho času) */
  updatedAt: string;
};

const DAILY_VARS = [
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "cape_max",
].join(",");

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Šanca na búrku: CAPE je palivo, zrážky spúšťač – kombinujeme oboje. */
function stormChance(cape: number | null, precip: number | null, prob: number | null): number | null {
  if (cape == null) return null;
  const fuel = Math.max(0, Math.min(1, (cape - 150) / 1850));
  const trigger = Math.max(
    prob == null ? 0 : prob / 100,
    precip == null ? 0 : Math.min(1, precip / 8),
  );
  return Math.round(100 * fuel * (0.35 + 0.65 * trigger));
}

/** Slot pre cache – dáta obnovujeme 3× denne (00, 08, 16 h miestneho času). */
function slotKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = Number(get("hour"));
  return `${get("year")}-${get("month")}-${get("day")}-${Math.floor(hour / 8)}`;
}

export const getDistrictForecast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres };
  })
  .handler(async ({ data }): Promise<DistrictForecast> => {
    setResponseHeader("Cache-Control", "public, max-age=1800, s-maxage=7200");
    const center = districtCenter(data.okres);
    if (!center) throw new Error("Okres sa nenašiel.");

    const slot = slotKey();
    return cached(`district-forecast:${center.name}:${slot}`, 8 * 60 * 60_000, async () => {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
        `&daily=${DAILY_VARS}&models=${FORECAST_MODELS.map((m) => m.id).join(",")}` +
        `&timezone=Europe%2FBratislava&forecast_days=3`;
      const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) throw new Error("Predpoveď sa nepodarilo načítať.");
      const json = (await res.json()) as { daily?: Record<string, unknown> };
      const daily = json.daily ?? {};
      const dates = (daily["time"] as string[] | undefined) ?? [];

      const pick = (name: string, id: string): unknown[] =>
        (daily[`${name}_${id}`] as unknown[] | undefined) ??
        (daily[name] as unknown[] | undefined) ??
        [];

      const models: ModelForecast[] = [];
      for (const m of FORECAST_MODELS) {
        const tmax = pick("temperature_2m_max", m.id);
        if (!tmax.length) continue;
        const tmin = pick("temperature_2m_min", m.id);
        const prob = pick("precipitation_probability_max", m.id);
        const sum = pick("precipitation_sum", m.id);
        const wind = pick("wind_speed_10m_max", m.id);
        const gust = pick("wind_gusts_10m_max", m.id);
        const cape = pick("cape_max", m.id);
        const days: ModelDay[] = dates.map((date, i) => {
          const p = num(prob[i]);
          const s = num(sum[i]);
          return {
            date,
            tempMax: num(tmax[i]),
            tempMin: num(tmin[i]),
            precipProb: p,
            precipSum: s,
            windMax: num(wind[i]),
            gustMax: num(gust[i]),
            stormChance: stormChance(num(cape[i]), s, p),
          };
        });
        models.push({ id: m.id, label: m.label, days });
      }

      return {
        okres: center.name,
        dates,
        models,
        updatedAt: new Date().toISOString(),
      };
    });
  });
