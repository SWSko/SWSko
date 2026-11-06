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

// Fixed meteorological palette: no more than four shades in any colour family.
// Shared by the live layer, its legend, and the downloaded image.
const COLOR_FAMILIES: { end: number; shades: [number, number, number][] }[] = [
  { end: 0.15, shades: [[100, 30, 140], [120, 40, 160], [140, 65, 180], [160, 95, 200]] },
  { end: 0.3, shades: [[45, 65, 175], [45, 90, 195], [40, 120, 215], [40, 150, 230]] },
  { end: 0.48, shades: [[45, 170, 210], [65, 190, 215], [90, 210, 220], [155, 225, 230]] },
  { end: 0.52, shades: [[235, 235, 235]] },
  { end: 0.66, shades: [[190, 225, 145], [130, 210, 90], [85, 185, 65], [45, 155, 50]] },
  { end: 0.76, shades: [[245, 235, 140], [245, 230, 100], [240, 220, 60], [235, 205, 40]] },
  { end: 0.88, shades: [[250, 185, 85], [245, 160, 55], [245, 140, 40], [230, 110, 30]] },
  { end: 1, shades: [[235, 75, 55], [220, 50, 40], [180, 30, 35], [140, 20, 40]] },
];

/** Isotherms and colour bands both step by 2 °C. */
export const TEMP_STEP = 2;

/** Centre temperature of the 2 °C band a value falls in, so the fill has hard edges at every isotherm. */
export function tempBand(t: number, step = TEMP_STEP): number {
  return Math.floor(t / step) * step + step / 2;
}

/** Select a fixed shade for a 2 °C band; never interpolate additional shades. */
export function tempColor(level: UpperLevel, t: number): [number, number, number] {
  const [lo, hi] = LEVEL_RANGE[level];
  const f = Math.min(1, Math.max(0, (tempBand(t) - lo) / (hi - lo)));
  let start = 0;
  for (const family of COLOR_FAMILIES) {
    if (f < family.end || family.end === 1) {
      const index = Math.min(family.shades.length - 1, Math.floor((f - start) / (family.end - start) * family.shades.length));
      return family.shades[index];
    }
    start = family.end;
  }
  return [140, 20, 40];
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
