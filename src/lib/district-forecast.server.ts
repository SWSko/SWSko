import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { districtCenter } from "@/lib/district-centers";
import type {
  DistrictForecast,
  ModelDay,
  ModelForecast,
} from "@/lib/district-forecast.types";

const FORECAST_MODELS = [
  { id: "icon_seamless", label: "ICON (DWD)" },
  { id: "ecmwf_ifs025", label: "ECMWF IFS" },
  { id: "gfs_seamless", label: "GFS (NOAA)" },
  { id: "meteofrance_arpege_europe", label: "ARPEGE (Météo-France)" },
  { id: "ukmo_seamless", label: "UKMO" },
  { id: "knmi_harmonie_arome_europe", label: "HARMONIE (KNMI)" },
] as const;

const DAILY_VARS = [
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "cape_max",
].join(",");

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stormChance(cape: number | null, precip: number | null, probability: number | null) {
  if (cape == null) return null;
  const fuel = Math.max(0, Math.min(1, (cape - 150) / 1850));
  const trigger = Math.max(
    probability == null ? 0 : probability / 100,
    precip == null ? 0 : Math.min(1, precip / 8),
  );
  return Math.round(100 * fuel * (0.35 + 0.65 * trigger));
}

function slotKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}-${Math.floor(Number(get("hour")) / 8)}`;
}

export async function loadDistrictForecast(okres: string): Promise<DistrictForecast> {
  setResponseHeader("Cache-Control", "public, max-age=1800, s-maxage=7200");
  const center = districtCenter(okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return cached(`district-forecast:${center.name}:${slotKey()}`, 8 * 60 * 60_000, async () => {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
      `&daily=${DAILY_VARS}&models=${FORECAST_MODELS.map((model) => model.id).join(",")}` +
      `&timezone=Europe%2FBratislava&forecast_days=3`;
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error("Predpoveď sa nepodarilo načítať.");

    const json = (await response.json()) as { daily?: Record<string, unknown> };
    const daily = json.daily ?? {};
    const dates = (daily["time"] as string[] | undefined) ?? [];
    if (!dates.length) throw new Error("Zdroj nevrátil predpoveď.");

    const pick = (name: string, id: string): unknown[] =>
      (daily[`${name}_${id}`] as unknown[] | undefined) ??
      (daily[name] as unknown[] | undefined) ??
      [];

    const models: ModelForecast[] = [];
    for (const model of FORECAST_MODELS) {
      const tempMax = pick("temperature_2m_max", model.id);
      if (!tempMax.length) continue;
      const tempMin = pick("temperature_2m_min", model.id);
      const probability = pick("precipitation_probability_max", model.id);
      const precipitation = pick("precipitation_sum", model.id);
      const wind = pick("wind_speed_10m_max", model.id);
      const gust = pick("wind_gusts_10m_max", model.id);
      const cape = pick("cape_max", model.id);
      const days: ModelDay[] = dates.map((date, index) => {
        const precipProbability = num(probability[index]);
        const precipSum = num(precipitation[index]);
        return {
          date,
          tempMax: num(tempMax[index]),
          tempMin: num(tempMin[index]),
          precipProb: precipProbability,
          precipSum,
          windMax: num(wind[index]),
          gustMax: num(gust[index]),
          stormChance: stormChance(num(cape[index]), precipSum, precipProbability),
        };
      });
      models.push({ id: model.id, label: model.label, days });
    }

    if (!models.length) throw new Error("Zdroj nevrátil dáta modelov.");
    return { okres: center.name, dates, models, updatedAt: new Date().toISOString() };
  });
}