import { isMountainStation } from "@/lib/shmu-stations";
import { styleForJav } from "@/lib/jav-style";

/** Hodnota s miestom, kde bola nameraná. */
export type Extreme = { value: number; station: string };

/** Denný súhrn počasia na Slovensku (tabuľka weather_days) – bez mien a fotiek ľudí. */
export type WeatherDay = {
  day: string;
  tmax: Extreme | null;
  tmin: Extreme | null;
  /** mm za deň */
  precip: Extreme | null;
  /** náraz vetra mimo hrebeňov [km/h] */
  gust: Extreme | null;
  strikes: number;
  /** okresy s najviac bleskami */
  okresy: Array<{ okres: string; strikes: number }>;
  /** hlásenia ľudí podľa javu; null = za ten deň ich už nemáme */
  reports: Array<{ typ: string; count: number }> | null;
};

export const LIMITS = {
  strikes: 1000,
  stormReports: 10,
  gust: 80,
  precip: 40,
  heat: 35,
  frost: -18,
  reports: 25,
} as const;

export type DayReason = { id: string; emoji: string; label: string; text: string };

const nf = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 1 });
const at = (e: Extreme, unit: string) => `${nf.format(e.value)} ${unit} (${e.station})`;

export function reportCount(d: WeatherDay): number {
  return (d.reports ?? []).reduce((a, r) => a + r.count, 0);
}

/** Prečo je deň v archíve; prázdny zoznam = bežný deň. */
export function dayReasons(d: WeatherDay): DayReason[] {
  const out: DayReason[] = [];
  const storms = (d.reports ?? [])
    .filter((r) => /búrka|krup/i.test(r.typ))
    .reduce((a, r) => a + r.count, 0);
  if (d.strikes >= LIMITS.strikes || storms >= LIMITS.stormReports) {
    out.push({
      id: "burky",
      emoji: "⛈️",
      label: "Búrky",
      text:
        d.strikes > 0
          ? `${nf.format(d.strikes)} zaznamenaných výbojov`
          : `${nf.format(storms)} hlásení búrok a krúp`,
    });
  }
  if (d.gust && d.gust.value >= LIMITS.gust)
    out.push({ id: "vietor", emoji: "💨", label: "Silný vietor", text: at(d.gust, "km/h") });
  if (d.precip && d.precip.value >= LIMITS.precip)
    out.push({ id: "dazd", emoji: "🌧️", label: "Výdatné zrážky", text: at(d.precip, "mm") });
  if (d.tmax && d.tmax.value >= LIMITS.heat)
    out.push({ id: "horucava", emoji: "🔥", label: "Horúčava", text: at(d.tmax, "°C") });
  if (d.tmin && d.tmin.value <= LIMITS.frost)
    out.push({ id: "mraz", emoji: "🥶", label: "Silný mráz", text: at(d.tmin, "°C") });
  const count = reportCount(d);
  if (count >= LIMITS.reports) {
    const top = d.reports![0]!;
    out.push({
      id: "hlasenia",
      emoji: styleForJav(top.typ).emoji,
      label: "Veľa hlásení",
      text: `${nf.format(count)} hlásení od ľudí, najviac ${top.typ.toLowerCase()}`,
    });
  }
  return out;
}

export type WeatherDayInput = {
  lightning: Array<{ day: string; okres: string; strikes: number }>;
  temps: Array<{
    day: string;
    station_name: string;
    max_temp: number | null;
    min_temp: number | null;
  }>;
  observations: Array<{
    target_date: string;
    station_name: string;
    precip: number | null;
    gust: number | null;
  }>;
  /** už s miestnym dňom */
  reports: Array<{ day: string; typ: string }>;
  /** od tohto dňa archív hlásení ešte nie je premazaný */
  reportsSince: string;
};

function pick<T>(
  rows: T[],
  value: (r: T) => number | null,
  name: (r: T) => string,
  lowest = false,
): Extreme | null {
  let best: Extreme | null = null;
  for (const r of rows) {
    const v = value(r);
    if (v == null || !Number.isFinite(Number(v)) || isMountainStation(name(r))) continue;
    const n = Number(v);
    if (!best || (lowest ? n < best.value : n > best.value)) best = { value: n, station: name(r) };
  }
  return best;
}

/** Zostaví súhrny pre zadané dni; vysokohorské stanice sa do extrémov nepočítajú. */
export function buildWeatherDays(days: string[], input: WeatherDayInput): WeatherDay[] {
  return days.map((day) => {
    const temps = input.temps.filter((r) => r.day === day);
    const obs = input.observations.filter((r) => r.target_date === day);
    const lightning = input.lightning.filter((r) => r.day === day && r.strikes > 0);
    const types = new Map<string, number>();
    for (const r of input.reports) if (r.day === day) types.set(r.typ, (types.get(r.typ) ?? 0) + 1);
    return {
      day,
      tmax: pick(
        temps,
        (r) => r.max_temp,
        (r) => r.station_name,
      ),
      tmin: pick(
        temps,
        (r) => r.min_temp,
        (r) => r.station_name,
        true,
      ),
      precip: pick(
        obs,
        (r) => r.precip,
        (r) => r.station_name,
      ),
      gust: pick(
        obs,
        (r) => r.gust,
        (r) => r.station_name,
      ),
      strikes: lightning.reduce((a, r) => a + r.strikes, 0),
      okresy: lightning
        .map(({ okres, strikes }) => ({ okres, strikes }))
        .sort((a, b) => b.strikes - a.strikes)
        .slice(0, 5),
      reports:
        day < input.reportsSince
          ? null
          : [...types]
              .map(([typ, count]) => ({ typ, count }))
              .sort((a, b) => b.count - a.count || a.typ.localeCompare(b.typ)),
    };
  });
}

/** Posun dátumu YYYY-MM-DD o `n` dní. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
