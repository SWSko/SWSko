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
  {
    end: 0.125,
    shades: [
      [95, 25, 130],
      [115, 40, 155],
      [135, 60, 175],
      [155, 85, 195],
    ],
  },
  {
    end: 0.25,
    shades: [
      [25, 40, 140],
      [35, 60, 170],
      [45, 85, 195],
      [55, 110, 215],
    ],
  },
  {
    end: 0.375,
    shades: [
      [70, 150, 225],
      [95, 175, 235],
      [125, 200, 240],
      [160, 220, 245],
    ],
  },
  {
    end: 0.5,
    shades: [
      [25, 120, 55],
      [45, 150, 65],
      [80, 180, 85],
      [130, 205, 120],
    ],
  },
  {
    end: 0.625,
    shades: [
      [250, 240, 150],
      [248, 230, 105],
      [242, 215, 65],
      [235, 195, 40],
    ],
  },
  {
    end: 0.75,
    shades: [
      [248, 175, 80],
      [244, 150, 55],
      [238, 125, 40],
      [225, 100, 30],
    ],
  },
  {
    end: 0.875,
    shades: [
      [230, 70, 55],
      [210, 45, 40],
      [180, 30, 35],
      [150, 20, 35],
    ],
  },
  {
    end: 1,
    shades: [
      [175, 40, 120],
      [195, 60, 150],
      [215, 90, 180],
      [230, 125, 205],
    ],
  },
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
      const index = Math.min(
        family.shades.length - 1,
        Math.floor(((f - start) / (family.end - start)) * family.shades.length),
      );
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

/** Pravidelná mriežka výškových máp (riadky od juhu, stĺpce od západu). */
export type UpperGrid = { lat0: number; lon0: number; d: number; nx: number; ny: number };

/** Meta modelu (upper/{model}.json): beh, kroky a časy platnosti. */
export type UpperMeta = {
  model: UpperModel;
  /** YYYYMMDDHH */
  run: string;
  /** čas inicializácie behu (ISO UTC); null pri starých súboroch bez behu */
  init: string | null;
  /** predpovedný krok v hodinách od behu */
  steps: number[];
  /** čas platnosti (ISO UTC) */
  times: string[];
  levels: number[];
  grid: UpperGrid;
  scale: number;
  /** priečinok snímok behu v úložisku; null = starý 1° JSON */
  base: string | null;
  generatedAt: string;
};

/** Jeden čas jednej hladiny: teplota (°C), geopotenciál (dam), tlak na hladine mora (hPa); NaN = chýba. */
export type UpperFrame = { t: Float32Array; gh: Float32Array; msl: Float32Array };

/** Int16 LE (× scale, −32768 = chýba) v base64 → Float32Array. */
export function unpackField(b64: string, scale: number): Float32Array {
  const bin = atob(b64);
  const n = bin.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v & 0x8000) v -= 0x10000;
    out[i] = v === -32768 ? NaN : v / scale;
  }
  return out;
}

/** Bilineárna interpolácia spojitého poľa v bode; null mimo mriežky alebo pri chýbajúcich hodnotách. */
export function sampleField(
  g: UpperGrid,
  f: Float32Array,
  lat: number,
  lon: number,
): number | null {
  const x = (lon - g.lon0) / g.d;
  const y = (lat - g.lat0) / g.d;
  if (!(x >= 0 && y >= 0 && x <= g.nx - 1 && y <= g.ny - 1)) return null;
  const x0 = Math.min(Math.floor(x), g.nx - 2);
  const y0 = Math.min(Math.floor(y), g.ny - 2);
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * g.nx + x0;
  const v =
    f[i] * (1 - fx) * (1 - fy) +
    f[i + 1] * fx * (1 - fy) +
    f[i + g.nx] * (1 - fx) * fy +
    f[i + g.nx + 1] * fx * fy;
  return Number.isFinite(v) ? v : null;
}

/** Starý súbor 1° (upper/{model}-{level}.json) – len prechodne, kým nie je nový formát. */
export function legacyMeta(d: UpperTempData): UpperMeta {
  const run = /^\d{10}$/.test(String((d as { run?: string }).run ?? ""))
    ? String((d as { run?: string }).run)
    : null;
  const init = run
    ? `${run.slice(0, 4)}-${run.slice(4, 6)}-${run.slice(6, 8)}T${run.slice(8, 10)}:00:00Z`
    : null;
  return {
    model: d.model,
    run: run ?? d.times[0],
    init,
    steps: d.times.map((t) =>
      init ? Math.round((Date.parse(t) - Date.parse(init)) / 3_600_000) : NaN,
    ),
    times: d.times,
    levels: [850, 700, 500],
    grid: {
      lat0: d.lats[0],
      lon0: d.lons[0],
      d: d.lats[1] - d.lats[0],
      nx: d.lons.length,
      ny: d.lats.length,
    },
    scale: 10,
    base: null,
    generatedAt: d.generatedAt,
  };
}

export function legacyFrame(d: UpperTempData, i: number): UpperFrame {
  const f = (a: (number | null)[] | undefined) =>
    Float32Array.from(a ?? [], (v) => (v == null ? NaN : v));
  return { t: f(d.values[i]), gh: f(d.gph?.[i]), msl: f(d.mslp?.[i]) };
}
