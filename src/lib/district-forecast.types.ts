export type ModelDay = {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  precipProb: number | null;
  precipSum: number | null;
  windMax: number | null;
  gustMax: number | null;
  stormChance: number | null;
};

export type ModelForecast = { id: string; label: string; days: ModelDay[] };

export type DistrictForecast = {
  okres: string;
  dates: string[];
  models: ModelForecast[];
  updatedAt: string;
};