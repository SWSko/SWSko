// Shared types and colour scale for upper-air temperature maps (browser-safe).
export const UPPER_LEVELS = [850, 700, 500] as const;
export type UpperLevel = (typeof UPPER_LEVELS)[number];
import type { UpperModel } from "@/lib/upper-temp-models";
export { UPPER_MODELS, UPPER_MODEL_LABEL, type UpperModel } from "@/lib/upper-temp-models";

export type UpperTempData = {
  model: UpperModel;
  level: UpperLevel;
  lats: number[]; // south → north
  lons: number[]; // west → east
  times: string[]; // ISO UTC, 3-hour step
  values: (number | null)[][]; // [frame][row * lons.length + col]
  /** geopotenciál hladiny v dekametroch (dam), rovnaká mriežka ako values */
  gph?: (number | null)[][];
  /** tlak prepočítaný na hladinu mora (hPa) */
  mslp?: (number | null)[][];
  generatedAt: string;
  fetchedAt?: string;
};

/** Colour range per level (°C). */
export const LEVEL_RANGE: Record<UpperLevel, [number, number]> = {
  850: [-30, 30],
  700: [-36, 18],
  500: [-50, -6],
};

// Fixed meteorological palette: no more than four shades in any colour family.
// Shared by the live layer, its legend, and the downloaded image.
// Cold half (below the range midpoint): purple, dark blue, light blue, green.
// Warm half: yellow, orange, red, purple. Max four shades per colour family.
const COLOR_FAMILIES: { end: number; shades: [number, number, number][] }[] = [
  { end: 0.125, shades: [[95, 25, 130], [115, 40, 155], [135, 60, 175], [155, 85, 195]] },
  { end: 0.25, shades: [[25, 40, 140], [35, 60, 170], [45, 85, 195], [55, 110, 215]] },
  { end: 0.375, shades: [[70, 150, 225], [95, 175, 235], [125, 200, 240], [160, 220, 245]] },
  { end: 0.5, shades: [[25, 120, 55], [45, 150, 65], [80, 180, 85], [130, 205, 120]] },
  { end: 0.625, shades: [[250, 240, 150], [248, 230, 105], [242, 215, 65], [235, 195, 40]] },
  { end: 0.75, shades: [[248, 175, 80], [244, 150, 55], [238, 125, 40], [225, 100, 30]] },
  { end: 0.875, shades: [[230, 70, 55], [210, 45, 40], [180, 30, 35], [150, 20, 35]] },
  { end: 1, shades: [[175, 40, 120], [195, 60, 150], [215, 90, 180], [230, 125, 205]] },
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
  return paletteAt(Math.min(1, Math.max(0, (tempBand(t) - lo) / (hi - lo))));
}

/** Odtieň palety pre podiel 0–1 rozsahu (spoločné pre teplotu aj geopotenciál). */
function paletteAt(f: number): [number, number, number] {
  let start = 0;
  for (const family of COLOR_FAMILIES) {
    if (f < family.end || family.end === 1) {
      const index = Math.min(family.shades.length - 1, Math.floor((f - start) / (family.end - start) * family.shades.length));
      return family.shades[index];
    }
    start = family.end;
  }
  return [230, 125, 205];
}

/** Geopotenciál: farebný rozsah (dam) pre každú hladinu – rovnaké spektrum ako teplota. */
export const GPH_RANGE: Record<UpperLevel, [number, number]> = {
  850: [104, 168],
  700: [256, 324],
  500: [500, 596],
};
export const GPH_STEP = 4;

/** Farba 4-dam pásu geopotenciálu – rovnaká paleta ako teplota (nízky = fialová/modrá, vysoký = červená). */
export function gphColor(level: UpperLevel, v: number): [number, number, number] {
  const [lo, hi] = GPH_RANGE[level];
  return paletteAt(Math.min(1, Math.max(0, (tempBand(v, GPH_STEP) - lo) / (hi - lo))));
}

/** Bilinear interpolation of the grid at a lat/lon, null outside. */
export function sampleGrid(
  d: UpperTempData,
  frame: number,
  lat: number,
  lon: number,
  grids: (number | null)[][] | undefined = d.values,
): number | null {
  const v = grids?.[frame];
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
