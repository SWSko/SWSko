import { aladinBase } from "@/lib/aladin";
import {
  fetchAladinDistricts,
  fetchIconDistricts,
  precipType,
  type AladinDistrictDay,
  type OwnModelId,
} from "@/lib/district-forecast.data";
import type { PrecipType } from "@/lib/district-forecast.types";
import { correctDays, correctTemps } from "@/lib/icon-correction";
import { okresToSlug } from "@/lib/okres-slug";
import { buildDays, consensus, type TextDay } from "@/lib/text-forecast";

type Series = Record<"t" | "p" | "s" | "n" | "g" | "k", Array<number | null>> & {
  /** CAPE – energia pre búrky; staršie súbory ju nemajú */
  c?: Array<number | null>;
};
/** Súbor „obce/<okres>.json“ z scripts/aladin (obec_files). */
type ObceFile = {
  run: string;
  times: string[];
  obce: Record<string, Series & { lat: number; lon: number; days: AladinDistrictDay[] }>;
};

export type ObecForecast = {
  run: string;
  times: string[];
  series: Series;
  days: AladinDistrictDay[];
  /** poloha obce; null pri náhradných hodnotách okresného mesta */
  at: { lat: number; lon: number } | null;
};

export type ObecHour = {
  time: string;
  temp: number | null;
  precip: number;
  /** nový sneh za hodinu, mm vody ≈ cm */
  snow: number;
  cloud: number | null;
  gust: number | null;
  type: PrecipType | null;
};

export type ObecDay = {
  date: string;
  tmax: number;
  tmin: number;
  precip: number;
  snow: number;
  gust: number | null;
  /** prevládajúci druh zrážok */
  type: PrecipType | null;
  /** počet hodín s mrznúcim dažďom */
  freezingHours: number;
  /** od tejto hodiny, ak ide len o zvyšok dňa („15:00“) */
  from: string | null;
};

/**
 * Predpoveď modelu v bode obce. Kým obec v súbore nie je, vráti hodnoty okresného mesta
 * (`at` = null), aby stránka nebola prázdna.
 */
export async function fetchObecForecast(
  model: OwnModelId,
  okres: string,
  obec: string,
): Promise<ObecForecast | null> {
  const prefix = model === "aladin" ? "" : `${model}/`;
  try {
    const res = await fetch(
      `${aladinBase()}/${prefix}obce/${okresToSlug(okres)}.json?t=${Math.floor(Date.now() / 600_000)}`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (res.ok) {
      const file = (await res.json()) as ObceFile;
      const o = file.obce[obec];
      if (o) {
        // skúšobná korekcia denných maxím platí len pre ICON-EU
        const t = model === "icon-eu" ? correctTemps(file.times, o.t, o.n) : o.t;
        return {
          run: file.run,
          times: file.times,
          series: { ...o, t },
          days: t === o.t ? o.days : correctDays(o.days, file.times, o.t, t),
          at: { lat: o.lat, lon: o.lon },
        };
      }
    }
  } catch {
    /* skúsime okresné mesto */
  }
  const all = await (model === "aladin" ? fetchAladinDistricts() : fetchIconDistricts());
  const series = all?.hourly?.districts[okres];
  const days = all?.districts.find((d) => d.name === okres)?.days;
  if (!all?.hourly || !series || !days) return null;
  return { run: all.run, times: all.hourly.times, series, days, at: null };
}

/** Aktuálna hodina v Bratislave v tvare časov modelu („2026-12-29T15:00“). */
export function currentHour(now = new Date()): string {
  return `${now.toLocaleString("sv-SE", { timeZone: "Europe/Bratislava" }).slice(0, 13).replace(" ", "T")}:00`;
}

/** Hodiny od `from` do konca výpočtu. */
export function obecHours(f: ObecForecast, from: string): ObecHour[] {
  const { t, p, s, n, g, k } = f.series;
  return f.times.flatMap((time, i) => {
    if (time < from) return [];
    const precip = p[i] ?? 0;
    const snow = s[i] ?? 0;
    return [
      {
        time,
        temp: t[i] ?? null,
        precip,
        snow,
        cloud: n[i] ?? null,
        gust: g[i] ?? null,
        // za hodinu stačí 0,1 mm; precipType má hranicu 0,2 mm pre celý deň
        type:
          precip >= 0.1
            ? precipType(Math.max(precip, 0.2), scaled(snow, precip), k[i] === 5)
            : null,
      },
    ];
  });
}

const scaled = (snow: number, precip: number) => (snow / precip) * Math.max(precip, 0.2);
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Textová predpoveď na dnes, zajtra a pozajtra len z hodín vybraného modelu. */
export function obecText(f: ObecForecast, from: string): TextDay[] {
  const { t, p, s, n, g, k, c } = f.series;
  const hours = f.times.map((time, i) =>
    consensus(time, [
      {
        temp: t[i] ?? null,
        precip: p[i] ?? null,
        // kg/m² vody → cm snehu v mierke, ktorú text očakáva (ako pri okresoch)
        snow: s[i] == null ? null : s[i]! * 0.7,
        cloud: n[i] ?? null,
        gust: g[i] ?? null,
        code: null,
        cape: c?.[i] ?? null,
        kind: k[i] ?? null,
      },
    ]),
  );
  return buildDays(hours, from);
}

/** Hodiny dňa so zrážkami a z nich s mrznúcim dažďom (kategória 5). */
function wetHours(f: ObecForecast, date: string, from: string) {
  let wet = 0;
  let freezing = 0;
  f.times.forEach((time, i) => {
    if (time < from || !time.startsWith(date) || !((f.series.p[i] ?? 0) > 0)) return;
    wet++;
    if (f.series.k[i] === 5) freezing++;
  });
  return { freezing, mostly: freezing > 0 && freezing * 2 >= wet };
}

/** Dni od dneška; neúplný dnešok sa dopočíta zo zvyšných hodín. */
export function obecDays(f: ObecForecast, from: string): ObecDay[] {
  const today = from.slice(0, 10);
  const days: ObecDay[] = f.days
    .filter((d) => d.date >= today)
    .map((d) => {
      const ice = wetHours(f, d.date, "");
      return {
        date: d.date,
        tmax: d.tmax,
        tmin: d.tmin,
        precip: d.precip,
        snow: d.snow,
        gust: d.gust,
        type: precipType(d.precip, d.precip * d.snowShare, ice.mostly),
        freezingHours: ice.freezing,
        from: null,
      };
    });
  if (days[0]?.date === today) return days;
  const rest = obecHours(f, from).filter((h) => h.time.startsWith(today) && h.temp != null);
  const first = rest[0];
  if (!first) return days;
  const temps = rest.map((h) => h.temp!);
  const gusts = rest.flatMap((h) => (h.gust == null ? [] : [h.gust]));
  const precip = rest.reduce((a, h) => a + h.precip, 0);
  const snow = rest.reduce((a, h) => a + h.snow, 0);
  const ice = wetHours(f, today, from);
  return [
    {
      date: today,
      tmax: Math.max(...temps),
      tmin: Math.min(...temps),
      precip: round1(precip),
      snow: round1(snow),
      gust: gusts.length ? Math.max(...gusts) : null,
      type: precipType(precip, snow, ice.mostly),
      freezingHours: ice.freezing,
      from: first.time.slice(11, 16),
    },
    ...days,
  ];
}
