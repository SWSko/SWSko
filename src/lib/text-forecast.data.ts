import type { DistrictCenter } from "@/lib/district-centers";
import { buildDays, consensus, type ModelHour, type TextForecast } from "@/lib/text-forecast";

/** Modely s hodinovými dátami (ALADIN máme zatiaľ len denne). */
const MODELS = [
  { id: "icon_d2", label: "ICON-D2" },
  { id: "icon_seamless", label: "ICON" },
  { id: "ecmwf_ifs025", label: "ECMWF" },
  { id: "meteofrance_arpege_europe", label: "ARPEGE" },
  { id: "knmi_harmonie_arome_europe", label: "HARMONIE" },
  { id: "ukmo_seamless", label: "UKMO" },
  { id: "gfs_seamless", label: "GFS" },
] as const;

const VARS = {
  temp: "temperature_2m",
  precip: "precipitation",
  snow: "snowfall",
  cloud: "cloud_cover",
  gust: "wind_gusts_10m",
  code: "weather_code",
  cape: "cape",
} as const;

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Teraz v Bratislave ako "YYYY-MM-DDTHH:00". */
export function bratislavaNow(now = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Bratislava",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:00`;
}

export async function fetchTextForecast(center: DistrictCenter): Promise<TextForecast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&hourly=${Object.values(VARS).join(",")}&models=${MODELS.map((m) => m.id).join(",")}` +
    `&timezone=Europe%2FBratislava&forecast_days=3&wind_speed_unit=kmh`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error("Textovú predpoveď sa nepodarilo načítať.");
  const hourly = ((await res.json()) as { hourly?: Record<string, unknown[]> }).hourly ?? {};
  const times = (hourly["time"] as string[] | undefined) ?? [];
  if (!times.length) throw new Error("Zdroj nevrátil hodinové dáta.");

  const used = MODELS.filter((m) =>
    (hourly[`${VARS.precip}_${m.id}`] ?? []).some((v) => num(v) != null),
  );
  const hours = times.map((time, i) =>
    consensus(
      time,
      used.map((m) => {
        const get = (k: keyof typeof VARS) => num(hourly[`${VARS[k]}_${m.id}`]?.[i]);
        const h: ModelHour = {
          temp: get("temp"),
          precip: get("precip"),
          snow: get("snow"),
          cloud: get("cloud"),
          gust: get("gust"),
          code: get("code"),
          cape: get("cape"),
        };
        return h;
      }),
    ),
  );

  return {
    okres: center.name,
    models: used.map((m) => m.label),
    days: buildDays(hours, bratislavaNow()),
    updatedAt: new Date().toISOString(),
  };
}
