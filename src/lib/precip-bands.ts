/**
 * Farebná stupnica úhrnov zrážok pre sťahované obrázky.
 *
 * Sedem pásiem podľa predlohy; šesť konečných hraníc je upraviteľných.
 */
export type PrecipBand = {
  /** Spodná hranica pásma vrátane (mm). */
  from: number;
  /** Horná hranica pásma vrátane (mm); Infinity pre posledné pásmo. */
  to: number;
  color: string;
  /** true = na tejto farbe sa číta biely text. */
  dark: boolean;
};

export const PRECIP_BANDS: PrecipBand[] = [
  { from: 0, to: 5, color: "#164500", dark: true },
  { from: 5, to: 15, color: "#00ff00", dark: false },
  { from: 15, to: 30, color: "#00ffff", dark: false },
  { from: 30, to: 50, color: "#0000ff", dark: true },
  { from: 50, to: 75, color: "#ff00ff", dark: true },
  { from: 75, to: 100, color: "#ff0000", dark: true },
  { from: 100, to: Infinity, color: "#800000", dark: true },
];

/** Nájde pásmo pre úhrn (hranice patria do nižšieho pásma, ako bola zvykom). */
export function precipBand(mm: number, bands: PrecipBand[] = PRECIP_BANDS): PrecipBand {
  for (const band of bands) if (mm <= band.to) return band;
  return bands[bands.length - 1] ?? PRECIP_BANDS[PRECIP_BANDS.length - 1];
}

/** Farba úhrnu v exportnom obrázku. */
export function precipColor(mm: number, bands: PrecipBand[] = PRECIP_BANDS): string {
  return precipBand(mm, bands).color;
}

/** Čitateľný text štítka: pri tmavých farbách biely, pri svetlých farba pásma. */
export function precipTextColor(mm: number, bands: PrecipBand[] = PRECIP_BANDS): string {
  const band = precipBand(mm, bands);
  return band.dark ? "#ffffff" : band.color;
}

/** Popis pásma v stupnici, napr. „0–5 mm“ alebo „nad 50 mm“. */
export function precipBandLabel(band: PrecipBand): string {
  return band.to === Infinity ? `nad ${band.from} mm` : `${band.from}–${band.to} mm`;
}

/** Vlastné hranice menia iba exportnú stupnicu, nie samotné merania. */
export function customPrecipBands(limits: number[]): PrecipBand[] | null {
  if (
    limits.length !== PRECIP_BANDS.length - 1 ||
    limits.some((n, i) => !Number.isFinite(n) || n <= (limits[i - 1] ?? 0))
  )
    return null;
  return PRECIP_BANDS.map((band, i) => ({
    ...band,
    from: limits[i - 1] ?? 0,
    to: limits[i] ?? Infinity,
  }));
}
