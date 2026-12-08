/** Prahové hodnoty pre nárazy vetra (m/s) — jednoducho upraviteľné. */
export const WIND_LEVELS = {
  /** vyznačenie na mape + automatické hlásenie */
  report: 15,
  /** hlásenie + flash news (upozornenie) + push */
  warning: 20,
  /** hlásenie + flash news (nebezpečenstvo) + push */
  danger: 25,
} as const;

/** okno, za ktoré sa nárazy zobrazujú na mape vetra */
export const WIND_WINDOW_MS = 60 * 60 * 1000;

export type WindLevel = "none" | "report" | "warning" | "danger";

export function windLevel(gustMs: number): WindLevel {
  if (gustMs >= WIND_LEVELS.danger) return "danger";
  if (gustMs >= WIND_LEVELS.warning) return "warning";
  if (gustMs >= WIND_LEVELS.report) return "report";
  return "none";
}

export function toKmh(gustMs: number): number {
  return Math.round(gustMs * 3.6);
}

export const WIND_LEVEL_COLOR: Record<Exclude<WindLevel, "none">, string> = {
  report: "#38bdf8",
  warning: "#f59e0b",
  danger: "#ef4444",
};

/** Staršie meranie už push nespustí (výpadok zdroja nesmie opakovať staré nárazy). */
export const WIND_ALERT_MAX_AGE_MS = 90 * 60 * 1000;

/** Je meranie dosť čerstvé na upozornenie? */
export function freshForAlert(measuredAt: string, now = Date.now()): boolean {
  const t = Date.parse(measuredAt);
  return Number.isFinite(t) && now - t < WIND_ALERT_MAX_AGE_MS;
}
