import type { DistrictCenter } from "@/lib/district-centers";
import type {
  DistrictForecast,
  ModelDay,
  ModelForecast,
  PrecipType,
} from "@/lib/district-forecast.types";
import { aladinBase } from "@/lib/aladin";
import { correctDays, correctTemps } from "@/lib/icon-correction";
import { openMeteoError } from "@/lib/open-meteo-error";

export const FORECAST_DAYS = 7;

const FORECAST_MODELS = [
  { id: "icon_seamless", label: "ICON (DWD)" },
  { id: "icon_d2", label: "ICON-D2 (2,2 km)" },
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
  "snowfall_sum",
  "weather_code",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "cape_max",
].join(",");

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Typ zrážok z podielu snehu na celkových zrážkach (voda v mm). */
export function precipType(
  precip: number | null,
  snowWater: number | null,
  freezing = false,
): PrecipType | null {
  if (precip == null || precip < 0.2) return null;
  if (freezing) return "mrznúci dážď";
  const share = Math.min(1, (snowWater ?? 0) / precip);
  if (share > 0.8) return "sneh";
  if (share >= 0.2) return "dážď so snehom";
  return "dážď";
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

export async function fetchDistrictForecast(center: DistrictCenter): Promise<DistrictForecast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&daily=${DAILY_VARS}&models=${FORECAST_MODELS.map((model) => model.id).join(",")}` +
    `&timezone=Europe%2FBratislava&forecast_days=${FORECAST_DAYS}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw await openMeteoError("Predpoveď sa nepodarilo načítať.", response);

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
    const snow = pick("snowfall_sum", model.id);
    const code = pick("weather_code", model.id);
    const days: ModelDay[] = dates.map((date, index) => {
      const precipProbability = num(probability[index]);
      const precipSum = num(precipitation[index]);
      const snowSum = num(snow[index]);
      const weatherCode = num(code[index]);
      return {
        date,
        tempMax: num(tempMax[index]),
        tempMin: num(tempMin[index]),
        precipProb: precipProbability,
        precipSum,
        // Open-Meteo: 7 cm snehu ≈ 10 mm vody
        snowSum,
        precipType: precipType(
          precipSum,
          snowSum == null ? null : snowSum / 0.7,
          weatherCode != null && [56, 57, 66, 67].includes(weatherCode),
        ),
        weatherCode,
        windMax: num(wind[index]),
        gustMax: num(gust[index]),
        stormChance: stormChance(num(cape[index]), precipSum, precipProbability),
      };
    });
    // krátkodobé modely (ICON-D2, HARMONIE…) majú len prvé dni – prázdne dni neukazujeme
    if (!days.some((d) => d.tempMax != null)) continue;
    models.push({ id: model.id, label: model.label, days });
  }

  if (!models.length) throw new Error("Zdroj nevrátil dáta modelov.");
  return { okres: center.name, dates, models, updatedAt: new Date().toISOString() };
}

export type AladinDistrictDay = {
  date: string;
  tmax: number;
  tmin: number;
  precip: number;
  snow: number;
  snowShare: number;
  frz: number;
  gust: number | null;
  cape: number | null;
};
export type AladinDistricts = {
  run: string;
  generated: string;
  districts: Array<{ name: string; days: AladinDistrictDay[] }>;
  /** hodinové hodnoty v okresných mestách (miestny začiatok hodiny) */
  hourly?: {
    times: string[];
    districts: Record<
      string,
      Record<"t" | "p" | "s" | "n" | "g" | "c" | "k", Array<number | null>> & {
        /** hranica sneženia [m n. m.] (len ICON-EU) */
        l?: Array<number | null>;
      }
    >;
  };
};

/** Denné a hodinové hodnoty nášho modelu pre okresné mestá SK (bucket „aladin“). */
async function fetchDistricts(path: string): Promise<AladinDistricts | null> {
  try {
    const res = await fetch(`${aladinBase()}/${path}?t=${Math.floor(Date.now() / 600_000)}`, {
      signal: AbortSignal.timeout(8_000),
    });
    return res.ok ? ((await res.json()) as AladinDistricts) : null;
  } catch {
    return null;
  }
}

/** ALADIN 2,3 km (scripts/aladin → districts.json). */
export const fetchAladinDistricts = () => fetchDistricts("districts.json");
/** ICON-EU 6,5 km (scripts/icon → icon-eu/districts.json) – hlavný model predpovedí. */
export async function fetchIconDistricts(): Promise<AladinDistricts | null> {
  const data = await fetchDistricts("icon-eu/districts.json");
  return data && correctIconDistricts(data);
}

/** Skúšobná korekcia denných maxím (icon-correction.ts) v hodinách aj dňoch okresných miest. */
export function correctIconDistricts(data: AladinDistricts): AladinDistricts {
  const hourly = data.hourly;
  if (!hourly) return data;
  const { times } = hourly;
  const temps = Object.fromEntries(
    Object.entries(hourly.districts).map(([name, s]) => [name, correctTemps(times, s.t, s.n)]),
  );
  return {
    ...data,
    districts: data.districts.map((d) => {
      const before = hourly.districts[d.name]?.t;
      const after = temps[d.name];
      return before && after ? { ...d, days: correctDays(d.days, times, before, after) } : d;
    }),
    hourly: {
      times,
      districts: Object.fromEntries(
        Object.entries(hourly.districts).map(([name, s]) => [name, { ...s, t: temps[name]! }]),
      ),
    },
  };
}

/** Vlastné modely v poradí dôležitosti: ICON-EU hlavný, ALADIN vedľajší. */
export const OWN_MODELS = [
  { id: "icon-eu", label: "ICON-EU (DWD, 6,5 km)", short: "ICON-EU 6,5 km (DWD)" },
  { id: "aladin", label: "ALADIN (ČHMÚ, 2,3 km)", short: "ALADIN 2,3 km (ČHMÚ)" },
] as const;
export type OwnModelId = (typeof OWN_MODELS)[number]["id"];
export type OwnDistricts = { model: (typeof OWN_MODELS)[number]; data: AladinDistricts };

/** Oba vlastné modely naraz; poradie podľa OWN_MODELS, chýbajúce vynechané. */
export async function fetchOwnDistricts(): Promise<OwnDistricts[]> {
  const [icon, aladin] = await Promise.all([fetchIconDistricts(), fetchAladinDistricts()]);
  const all: Array<{ model: OwnDistricts["model"]; data: AladinDistricts | null }> = [
    { model: OWN_MODELS[0], data: icon },
    { model: OWN_MODELS[1], data: aladin },
  ];
  return all.filter((x): x is OwnDistricts => !!x.data?.districts.length);
}

/** Vlastný model (ICON-EU / ALADIN) pre daný okres zoradený podľa dátumov ostatných modelov. */
export function districtModel(
  all: AladinDistricts | null,
  okres: string,
  dates: string[],
  model: { id: string; label: string } = OWN_MODELS[1],
): ModelForecast | null {
  const d = all?.districts.find((x) => x.name === okres);
  if (!d?.days.length) return null;
  const byDate = new Map(d.days.map((x) => [x.date, x]));
  if (!dates.some((date) => byDate.has(date))) return null;
  const days: ModelDay[] = dates.map((date) => {
    const x = byDate.get(date);
    if (!x)
      return {
        date,
        tempMax: null,
        tempMin: null,
        precipProb: null,
        precipSum: null,
        snowSum: null,
        precipType: null,
        weatherCode: null,
        windMax: null,
        gustMax: null,
        stormChance: null,
      };
    return {
      date,
      tempMax: x.tmax,
      tempMin: x.tmin,
      precipProb: null,
      precipSum: x.precip,
      snowSum: x.snow >= 0.1 ? x.snow : 0,
      precipType: precipType(x.precip, x.precip * x.snowShare, x.frz >= 2),
      weatherCode: null,
      windMax: null,
      gustMax: x.gust,
      stormChance: stormChance(x.cape, x.precip, null),
    };
  });
  return { id: model.id, label: model.label, days, run: all!.run };
}

/** Pridá ICON-EU (hlavný) a ALADIN (vedľajší) pred modely Open-Meteo (len Slovensko). */
export async function withOwnModels(forecast: DistrictForecast): Promise<DistrictForecast> {
  if (forecast.models.some((m) => m.id === "aladin" || m.id === "icon-eu")) return forecast;
  const own = (await fetchOwnDistricts())
    .map((x) => districtModel(x.data, forecast.okres, forecast.dates, x.model))
    .filter((m): m is ModelForecast => !!m);
  return own.length ? { ...forecast, models: [...own, ...forecast.models] } : forecast;
}
