export type PrecipType = "dážď" | "dážď so snehom" | "sneh" | "mrznúci dážď";

export type ModelDay = {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  precipProb: number | null;
  precipSum: number | null;
  /** nový sneh (cm) */
  snowSum: number | null;
  precipType: PrecipType | null;
  weatherCode: number | null;
  windMax: number | null;
  gustMax: number | null;
  stormChance: number | null;
};

export type ModelForecast = { id: string; label: string; days: ModelDay[]; run?: string };

export type DistrictForecast = {
  okres: string;
  dates: string[];
  models: ModelForecast[];
  updatedAt: string;
};
