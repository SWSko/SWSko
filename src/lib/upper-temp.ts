// Shared types and colour scale for upper-air temperature maps (browser-safe).
export const UPPER_LEVELS = [850, 700, 500] as const;
export type UpperLevel = (typeof UPPER_LEVELS)[number];
export const UPPER_MODELS = ["gfs", "icon"] as const;
export type UpperModel = (typeof UPPER_MODELS)[number];
export const UPPER_MODEL_LABEL: Record<UpperModel, string> = { gfs: "GFS", icon: "ICON" };

export type UpperTempData = {
  model: UpperModel;
  level: UpperLevel;
  lats: number[]; // south → north
  lons: number[]; // west → east
  times: string[]; // ISO UTC, 3-hour step
  values: (number | null)[][]; // [frame][row * lons.length + col]
  generatedAt: string;
};

/** Colour range per level (°C). */
export const LEVEL_RANGE: Record<UpperLevel, [number, number]> = {
  850: [-30, 30],
  700: [-36, 18],
  500: [-50, -6],
};

const STOPS: [number, [number, number, number]][] = [
  [0, [120, 40, 160]],
  [0.15, [60, 70, 200]],
  [0.3, [40, 150, 230]],
  [0.45, [90, 210, 220]],
  [0.5, [235, 235, 235]],
  [0.58, [130, 210, 90]],
  [0.7, [240, 220, 60]],
  [0.82, [245, 140, 40]],
  [0.92, [220, 50, 40]],
  [1, [140, 20, 40]],
];

/** Isotherms and colour bands both step by 2 °C. */
export const TEMP_STEP = 2;

/** Centre temperature of the 2 °C band a value falls in, so the fill has hard edges at every isotherm. */
export function tempBand(t: number, step = TEMP_STEP): number {
  return Math.floor(t / step) * step + step / 2;
}

/** Fraction where 0 °C sits inside the level range, so the white band stays on freezing where possible. */
export function tempColor(level: UpperLevel, t: number): [number, number, number] {
  const [lo, hi] = LEVEL_RANGE[level];
  const f = Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
  for (let i = 1; i < STOPS.length; i++) {
    const [p1, c1] = STOPS[i];
    const [p0, c0] = STOPS[i - 1];
    if (f <= p1) {
      const k = (f - p0) / (p1 - p0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as [number, number, number];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

/** Bilinear interpolation of the grid at a lat/lon, null outside. */
export function sampleGrid(d: UpperTempData, frame: number, lat: number, lon: number): number | null {
  const v = d.values[frame];
  if (!v) return null;
  const dy = d.lats[1] - d.lats[0];
  const dx = d.lons[1] - d.lons[0];
  const y = (lat - d.lats[0]) / dy;
  const x = (lon - d.lons[0]) / dx;
  if (x < 0 || y < 0 || x > d.lons.length - 1 || y > d.lats.length - 1) return null;
  const x0 = Math.min(Math.floor(x), d.lons.length - 2);
  const y0 = Math.min(Math.floor(y), d.lats.length - 2);
  const fx = x - x0;
  const fy = y - y0;
  const n = d.lons.length;
  const a = v[y0 * n + x0], b = v[y0 * n + x0 + 1], c = v[(y0 + 1) * n + x0], e = v[(y0 + 1) * n + x0 + 1];
  if (a == null || b == null || c == null || e == null) return null;
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + e * fx * fy;
}
