import type { DistrictCenter } from "@/lib/district-centers";
import type { HourPoint, HourlyForecast } from "@/lib/hourly-forecast.types";
import { openMeteoError } from "@/lib/open-meteo-error";

const HOURLY_VARS = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "snowfall",
  "wind_speed_10m",
  "wind_gusts_10m",
  "wind_direction_10m",
  "relative_humidity_2m",
  "cloud_cover",
  "weather_code",
  "is_day",
].join(",");

const CURRENT_VARS = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "dew_point_2m",
  "surface_pressure",
  "pressure_msl",
  "wind_speed_10m",
  "wind_gusts_10m",
  "wind_direction_10m",
  "precipitation",
  "cloud_cover",
  "weather_code",
].join(",");

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Načíta hodinovú predpoveď a aktuálne podmienky z Open-Meteo (najlepší dostupný model pre dané miesto). */
export async function fetchHourlyForecast(center: DistrictCenter): Promise<HourlyForecast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&hourly=${HOURLY_VARS}&current=${CURRENT_VARS}&daily=uv_index_max` +
    `&timezone=Europe%2FBratislava&forecast_days=3`;

  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok)
    throw await openMeteoError("Hodinovú predpoveď sa nepodarilo načítať.", response);

  const json = (await response.json()) as {
    hourly?: Record<string, unknown>;
    current?: Record<string, unknown>;
    daily?: Record<string, unknown>;
  };

  const hourly = json.hourly ?? {};
  const times = (hourly["time"] as string[] | undefined) ?? [];
  if (!times.length) throw new Error("Zdroj nevrátil hodinovú predpoveď.");

  const col = (name: string): unknown[] => (hourly[name] as unknown[] | undefined) ?? [];
  const temp = col("temperature_2m");
  const apparent = col("apparent_temperature");
  const prob = col("precipitation_probability");
  const precip = col("precipitation");
  const snow = col("snowfall");
  const wind = col("wind_speed_10m");
  const gust = col("wind_gusts_10m");
  const windDir = col("wind_direction_10m");
  const humidity = col("relative_humidity_2m");
  const cloud = col("cloud_cover");
  const code = col("weather_code");
  const isDay = col("is_day");

  // ponecháme len hodiny od aktuálnej hodiny ďalej, maximálne 24
  const nowMs = Date.now() - 60 * 60_000;
  const all: HourPoint[] = times.map((time, i) => ({
    time,
    temp: num(temp[i]),
    apparent: num(apparent[i]),
    precipProb: num(prob[i]),
    precip: num(precip[i]),
    snow: num(snow[i]),
    wind: num(wind[i]),
    gust: num(gust[i]),
    windDir: num(windDir[i]),
    humidity: num(humidity[i]),
    cloud: num(cloud[i]),
    code: num(code[i]),
    isDay: isDay[i] !== 0,
  }));
  const fromNow = all.filter((h) => new Date(h.time).getTime() >= nowMs);
  const upcoming = fromNow.length ? fromNow : all;
  const hours = upcoming.slice(0, 24);

  const current = json.current ?? {};
  // pri zvolenom modeli Open-Meteo pridáva do názvu stĺpca príponu modelu
  const daily = json.daily ?? {};
  const uvList =
    (daily["uv_index_max"] as unknown[] | undefined) ??
    (daily["uv_index_max_icon_seamless"] as unknown[] | undefined) ??
    [];

  return {
    okres: center.name,
    current: {
      temp: num(current["temperature_2m"]),
      apparent: num(current["apparent_temperature"]),
      humidity: num(current["relative_humidity_2m"]),
      dewPoint: num(current["dew_point_2m"]),
      pressure: num(current["pressure_msl"]) ?? num(current["surface_pressure"]),
      uvIndex: num(uvList[0]),
      wind: num(current["wind_speed_10m"]),
      gust: num(current["wind_gusts_10m"]),
      windDir: num(current["wind_direction_10m"]),
      precip: num(current["precipitation"]),
      cloud: num(current["cloud_cover"]),
      code: num(current["weather_code"]),
    },
    hours,
    upcoming,
    updatedAt: new Date().toISOString(),
  };
}
