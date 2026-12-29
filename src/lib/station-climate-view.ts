import type { ClimateDay, ClimateMetric } from "@/lib/station-climate";

/** Farby radov: prvý je vybraná stanica a rok, druhý to, s čím porovnávame. */
export const COLOR_A = "#0284c7";
export const COLOR_B = "#d97706";

export type ClimateSeries = { label: string; year: number; days: ClimateDay[] };

export const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "máj",
  "jún",
  "júl",
  "aug",
  "sep",
  "okt",
  "nov",
  "dec",
];

export const CHARTS: Array<{
  key: ClimateMetric;
  label: string;
  title: string;
  unit: string;
  digits: number;
}> = [
  {
    key: "tmax",
    label: "Denné maximá",
    title: "Priemerná denná najvyššia teplota",
    unit: "°C",
    digits: 1,
  },
  {
    key: "tmin",
    label: "Nočné minimá",
    title: "Priemerná denná najnižšia teplota",
    unit: "°C",
    digits: 1,
  },
  { key: "precip", label: "Zrážky", title: "Mesačný úhrn zrážok", unit: "mm", digits: 0 },
  { key: "sun", label: "Slnečný svit", title: "Hodiny slnečného svitu", unit: "h", digits: 0 },
];

export const fmt = (v: number, digits: number) =>
  new Intl.NumberFormat("sk-SK", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .format(Number(v.toFixed(digits)) + 0)
    .replace("-", "−");

/** „2026-08-05“ aj „08-05“ → „5. 8.“ */
export const shortDate = (day: string) => {
  const [m, d] = day.slice(-5).split("-").map(Number);
  return `${d}. ${m}.`;
};
