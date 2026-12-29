/** Jedna hodina predpovede pre konkrétne miesto. */
export type HourPoint = {
  /** ISO čas v lokálnom pásme Europe/Bratislava. */
  time: string;
  temp: number | null;
  apparent: number | null;
  precipProb: number | null;
  precip: number | null;
  /** nový sneh v cm */
  snow: number | null;
  wind: number | null;
  gust: number | null;
  windDir?: number | null;
  humidity: number | null;
  cloud: number | null;
  code: number | null;
  /** false = noc (ikona mesiaca namiesto slnka) */
  isDay?: boolean;
};

/** Aktuálne podmienky v mieste — nad rámec toho, čo hlásia stanice. */
export type CurrentConditions = {
  temp: number | null;
  apparent: number | null;
  humidity: number | null;
  dewPoint: number | null;
  pressure: number | null;
  uvIndex: number | null;
  wind: number | null;
  gust: number | null;
  windDir?: number | null;
  precip: number | null;
  cloud: number | null;
  code: number | null;
};

export type HourlyForecast = {
  okres: string;
  current: CurrentConditions;
  hours: HourPoint[];
  /** všetky hodiny od aktuálnej až po koniec tretieho dňa – pre výber dňa */
  upcoming: HourPoint[];
  updatedAt: string;
};
