/** Spoločný typ merania stanice (klientsky bezpečný modul). */
export type StationReading = {
  id: string;
  name: string;
  temp: number;
  obsTime: string;
  lat?: number;
  lon?: number;
  alt?: number;
  source: "SHMÚ" | "METAR" | "ČHMÚ" | "GeoSphere" | "IMGW" | "HungaroMet" | "Open-Meteo";
  /** relatívna vlhkosť [%] */
  humidity?: number | null;
  /** priemerná rýchlosť vetra [m/s] */
  wind?: number | null;
  /** nárazy vetra [m/s] */
  gust?: number | null;
  /** smer vetra [°] */
  windDir?: number | null;
  /** tlak vzduchu [hPa] */
  pressure?: number | null;
  /** úhrn zrážok [mm] */
  rain?: number | null;
  /** trvanie slnečného svitu za minútu [s] */
  sunshine?: number | null;
  /** výška snehovej pokrývky [cm] */
  snow?: number | null;
  /** horizontálna dohľadnosť [m], ak ju stanica meria */
  visibility?: number | null;
};
