import { MEAN_MODEL, modelLabel, type ModelSummary } from "@/lib/forecast-eval";

/** Farbu má len Priemer SWS (fialová) a zvolený model (oranžová), ostatné sú sivé. */
export const COLORS =
  "[--eval-mean:#8a5ae0] [--eval-pick:#f47230] [--eval-warm:#ec4647] [--eval-cold:#257de0] [--eval-hit:#16966f] [--eval-false:#d18f00] [--eval-missed:#257de0] dark:[--eval-hit:#1f9f78] dark:[--eval-false:#c08a1a] dark:[--eval-missed:#338ced] dark:[--eval-mean:#9a72e8] dark:[--eval-pick:#e76624] dark:[--eval-warm:#eb6263] dark:[--eval-cold:#338ced]";
export const OTHER = "color-mix(in oklab, var(--muted-foreground) 45%, transparent)";
export const AXIS_TICK = { fontSize: 11, fill: "var(--muted-foreground)" };

export type Metric = "score" | "tmax" | "tmin" | "precip";
export const METRICS: Record<
  Metric,
  {
    label: string;
    title: string;
    unit: string;
    digits: number;
    get: (m: ModelSummary) => number | null;
  }
> = {
  score: { label: "Známka", title: "Známka 0–100", unit: "", digits: 0, get: (m) => m.score },
  tmax: {
    label: "Max. teplota",
    title: "Priemerná chyba maxima",
    unit: " °C",
    digits: 1,
    get: (m) => m.tmaxMae,
  },
  tmin: {
    label: "Min. teplota",
    title: "Priemerná chyba minima",
    unit: " °C",
    digits: 1,
    get: (m) => m.tminMae,
  },
  precip: {
    label: "Zrážky",
    title: "Priemerná chyba úhrnu v daždivých dňoch",
    unit: " mm",
    digits: 1,
    get: (m) => m.precipWetMae,
  },
};

export const num = (v: number, digits: number) =>
  v.toLocaleString("sk-SK", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const show = (v: number | null | undefined, metric: Metric) =>
  v == null ? "–" : `${num(v, METRICS[metric].digits)}${METRICS[metric].unit}`;
export const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${num(Math.abs(v), 1)}`;
export const shortDay = (iso: string) => `${Number(iso.slice(8, 10))}. ${Number(iso.slice(5, 7))}.`;
/** „ICON-EU 6,5 km (DWD)“ → „ICON-EU“, aby sa názov zmestil aj na mobile. */
export const shortLabel = (id: string) =>
  id === MEAN_MODEL
    ? modelLabel(id)
    : modelLabel(id)
        .replace(/ [\d,]+ km/, "")
        .replace(/ \(.*\)$/, "");

export const colorOf = (model: string, pick: string) =>
  model === MEAN_MODEL ? "var(--eval-mean)" : model === pick ? "var(--eval-pick)" : OTHER;

/** Zoradí modely od najlepšieho v zvolenej veličine; bez hodnoty idú na koniec. */
export function sortBy(models: ModelSummary[], metric: Metric): ModelSummary[] {
  const { get } = METRICS[metric];
  const sign = metric === "score" ? -1 : 1;
  return [...models].sort((a, b) => {
    const [x, y] = [get(a), get(b)];
    return x == null ? (y == null ? 0 : 1) : y == null ? -1 : sign * (x - y);
  });
}
