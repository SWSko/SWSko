/** Vstupné dáta pre ručne tvorenú grafiku predpovede (admin → Tvorba predpovede). */

export type ForecastIconKind =
  | "jasno"
  | "polojasno"
  | "oblacno"
  | "dazd"
  | "prehanky"
  | "burky"
  | "snezenie"
  | "hmla";

export const FORECAST_ICON_LABELS: Record<ForecastIconKind, string> = {
  jasno: "Jasno",
  polojasno: "Polojasno",
  oblacno: "Oblačno",
  dazd: "Dážď",
  prehanky: "Prehánky",
  burky: "Búrky",
  snezenie: "Sneženie",
  hmla: "Hmla",
};

export const FORECAST_ICON_COLORS: Record<ForecastIconKind, string> = {
  jasno: "#fbbf24",
  polojasno: "#facc15",
  oblacno: "#94a3b8",
  dazd: "#38bdf8",
  prehanky: "#22d3ee",
  burky: "#a78bfa",
  snezenie: "#e2e8f0",
  hmla: "#cbd5e1",
};

/** Ikona umiestnená kliknutím na mapu (relatívne súradnice 0–1 v rámci plátna). */
export type ForecastIconPlacement = {
  id: string;
  kind: ForecastIconKind;
  /** Vodorovná pozícia 0–1 v rámci plátna. */
  x: number;
  /** Zvislá pozícia 0–1 v rámci plátna. */
  y: number;
  /** Teplota od. */
  temp?: number | null;
  /** Teplota do (rozmedzie). */
  tempTo?: number | null;
};

export type ForecastImageInput = {
  title: string;
  /** ISO dátum platnosti (YYYY-MM-DD). */
  validDate: string;
  text: string;
  tempMin?: number | null;
  tempMax?: number | null;
  windSpeed?: number | null;
  windGust?: number | null;
  windDir?: string;
  icons: ForecastIconPlacement[];
};

export const EMPTY_FORECAST_INPUT: ForecastImageInput = {
  title: "Predpoveď počasia",
  validDate: new Date().toISOString().slice(0, 10),
  text: "",
  tempMin: null,
  tempMax: null,
  windSpeed: null,
  windGust: null,
  windDir: "",
  icons: [],
};
