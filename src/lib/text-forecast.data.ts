import type { DistrictCenter } from "@/lib/district-centers";
import {
  buildDays,
  consensus,
  type ConsensusHour,
  type ModelHour,
  type TextForecast,
} from "@/lib/text-forecast";
import type { AladinDistricts } from "@/lib/district-forecast.data";
import { openMeteoError } from "@/lib/open-meteo-error";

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

/**
 * Hodiny ALADIN pre okres (primárny zdroj); ostatné modely slúžia len ako kontrola
 * (`others` = podiel modelov so zrážkami). Hodiny mimo behu ALADIN ostanú zo zhody modelov.
 */
export function mergeAladin(
  cons: ConsensusHour[],
  aladin: AladinDistricts | null,
  okres: string,
): { hours: ConsensusHour[]; run: string | null } {
  const d = aladin?.hourly?.districts[okres];
  const times = aladin?.hourly?.times;
  if (!d || !times?.length) return { hours: cons, run: null };
  const byTime = new Map(cons.map((h) => [h.time, h]));
  const al = new Map<string, ConsensusHour>();
  times.forEach((time, i) => {
    const s = d.s[i];
    const hour = consensus(time, [
      {
        temp: d.t[i] ?? null,
        precip: d.p[i] ?? null,
        // ALADIN: kg/m² vody → cm snehu v rovnakej mierke ako Open-Meteo
        snow: s == null ? null : s * 0.7,
        cloud: d.n[i] ?? null,
        gust: d.g[i] ?? null,
        code: null,
        cape: d.c[i] ?? null,
        kind: d.k[i] ?? null,
      },
    ]);
    if (hour.temp == null) return;
    const other = byTime.get(time);
    al.set(time, other ? { ...hour, others: other.wet } : hour);
  });
  if (!al.size) return { hours: cons, run: null };
  const hours = [...cons.filter((h) => !al.has(h.time)), ...al.values()].sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  return { hours, run: aladin!.run };
}

/** Vlastné modely okresov (hlavný prvý); `name` pre popis zdroja textu. */
export type OwnSource = { name: string; data: AladinDistricts };

export async function fetchTextForecast(
  center: DistrictCenter,
  own: OwnSource[] = [],
): Promise<TextForecast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&hourly=${Object.values(VARS).join(",")}&models=${MODELS.map((m) => m.id).join(",")}` +
    `&timezone=Europe%2FBratislava&forecast_days=3&wind_speed_unit=kmh`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw await openMeteoError("Textovú predpoveď sa nepodarilo načítať.", res);
  const hourly = ((await res.json()) as { hourly?: Record<string, unknown[]> }).hourly ?? {};
  const times = (hourly["time"] as string[] | undefined) ?? [];
  if (!times.length) throw new Error("Zdroj nevrátil hodinové dáta.");

  const used = MODELS.filter((m) =>
    (hourly[`${VARS.precip}_${m.id}`] ?? []).some((v) => num(v) != null),
  );
  const cons = times.map((time, i) =>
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

  // od vedľajšieho po hlavný: hlavný model (ICON-EU) prepíše hodiny vedľajšieho (ALADIN)
  let hours = cons;
  let main: { name: string; run: string } | null = null;
  for (const src of [...own].reverse()) {
    const merged = mergeAladin(hours, src.data, center.name);
    hours = merged.hours;
    if (merged.run) main = { name: src.name, run: merged.run };
  }
  return {
    okres: center.name,
    models: used.map((m) => m.label),
    aladinRun: main?.run ?? null,
    mainModel: main?.name ?? null,
    days: buildDays(hours, bratislavaNow()),
    updatedAt: new Date().toISOString(),
  };
}
