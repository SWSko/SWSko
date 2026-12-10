/**
 * Načíta najnovšiu radarovú mozaiku RainViewer pre výrez Slovenska
 * a prevedie farby dlaždíc na hrubé pásma intenzity zrážok.
 * Vzniknutá mriežka sa ďalej zhlukuje do „zrážkových buniek“ (precip-cells.ts).
 */

const ZOOM = 7;
const TILE = 256;
/** krok vzorkovania mozaiky v pixeloch (1 px ≈ 0,8 km pri zoome 7) */
const STEP = 3;
const BBOX = { minLat: 47.5, maxLat: 49.8, minLon: 16.6, maxLon: 22.8 };

export type PrecipLevel = 1 | 2;

export const PRECIP_LEVELS: Record<
  PrecipLevel,
  { label: string; color: string; dbz: string }
> = {
  1: { label: "Dážď", color: "#38bdf8", dbz: "25–45 dBZ" },
  2: { label: "Silný dážď", color: "#f43f5e", dbz: "nad ~45 dBZ" },
};

export type PrecipGrid = {
  /** intenzita 0–2 pre každú bunku mriežky (0 = sucho, 1 = dážď, 2 = silný dážď) */
  levels: Uint8Array;
  cols: number;
  rows: number;
  /** prevod indexu mriežky na zemepisné súradnice */
  latOf: (row: number) => number;
  lonOf: (col: number) => number;
  /** čas snímku (ms) */
  time: number;
  /** najvyššia odrazivosť bunky v dBZ (len radar SHMÚ; 0 = sucho) */
  dbz?: Uint8Array;
};

/** Prahové hodnoty pre klasifikáciu pixelov radarovej mozaiky. */
export type PrecipClassifyOptions = {
  alphaMin?: number;
  intensityMin?: number;
  saturationMin?: number;
  heavyPurple?: { rMin: number; bMin: number; gDelta: number };
  heavyRed?: { rMin: number; gMax: number; bMax: number };
  rainOrange?: { rMin: number; gMin: number; gMax: number; bMax: number };
  rainYellow?: { rMin: number; gMin: number; bMax: number };
  rainGreen?: { gMin: number; gLeadMin: number; bLeadMin: number };
  rainBlue?: { bMin: number; bLeadMin: number; rLeadMin: number };
};

const DEFAULT_CLASSIFY = {
  alphaMin: 200,
  intensityMin: 80,
  saturationMin: 60,
  heavyPurple: { rMin: 110, bMin: 110, gDelta: 60 },
  heavyRed: { rMin: 210, gMax: 80, bMax: 80 },
  rainOrange: { rMin: 180, gMin: 85, gMax: 170, bMax: 90 },
  rainYellow: { rMin: 190, gMin: 170, bMax: 110 },
  rainGreen: { gMin: 120, gLeadMin: 20, bLeadMin: 20 },
  rainBlue: { bMin: 140, bLeadMin: 20, rLeadMin: 40 },
} satisfies PrecipClassifyOptions;

type ResolvedClassifyOptions = typeof DEFAULT_CLASSIFY;

function resolveClassifyOptions(
  options?: PrecipClassifyOptions,
): ResolvedClassifyOptions {
  if (!options) return DEFAULT_CLASSIFY;
  return {
    alphaMin: options.alphaMin ?? DEFAULT_CLASSIFY.alphaMin,
    intensityMin: options.intensityMin ?? DEFAULT_CLASSIFY.intensityMin,
    saturationMin: options.saturationMin ?? DEFAULT_CLASSIFY.saturationMin,
    heavyPurple: { ...DEFAULT_CLASSIFY.heavyPurple, ...options.heavyPurple },
    heavyRed: { ...DEFAULT_CLASSIFY.heavyRed, ...options.heavyRed },
    rainOrange: { ...DEFAULT_CLASSIFY.rainOrange, ...options.rainOrange },
    rainYellow: { ...DEFAULT_CLASSIFY.rainYellow, ...options.rainYellow },
    rainGreen: { ...DEFAULT_CLASSIFY.rainGreen, ...options.rainGreen },
    rainBlue: { ...DEFAULT_CLASSIFY.rainBlue, ...options.rainBlue },
  };
}

/** Predvolené prahy používané na verejnej mape aj serverovej detekcii. */
export const DEFAULT_PRECIP_CLASSIFY: PrecipClassifyOptions = DEFAULT_CLASSIFY;


function lonToPx(lon: number): number {
  return ((lon + 180) / 360) * TILE * 2 ** ZOOM;
}

function latToPx(lat: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** ZOOM;
}

function pxToLon(px: number): number {
  return (px / (TILE * 2 ** ZOOM)) * 360 - 180;
}

function pxToLat(py: number): number {
  const n = Math.PI - 2 * Math.PI * (py / (TILE * 2 ** ZOOM));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function loadTile(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Zjednodušená dvojúrovňová stupnica z radarovej mozaiky RainViewer:
 * 1 = bežný dážď (modrá/zelená/žltá/oranžová)
 * 2 = silný dážď s vysokou odrazivosťou (sýta červená a fialová)
 *
 * Prahy sú parametrizovateľné, aby sa dali v admin paneli doladiť.
 */
export function classifyPrecipPixel(
  r: number,
  g: number,
  b: number,
  a: number,
  options?: PrecipClassifyOptions,
): number {
  const o = resolveClassifyOptions(options);

  // priehľadné a takmer priehľadné pixely = okraje dlaždíc / maska, nie zrážky
  if (a < o.alphaMin) return 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < o.intensityMin) return 0;
  // sivé/béžové odtiene (maska pokrytia, nie zrážky)
  if (max - min < o.saturationMin) return 0;

  const hp = o.heavyPurple;
  // fialová / purpurová – extrémna intenzita
  if (r > hp.rMin && b > hp.bMin && g < Math.min(r, b) - hp.gDelta) return 2;

  const hr = o.heavyRed;
  // sýta červená – vysoká odrazivosť, ale iba pri dostatočne nasýtených farbách
  if (r > hr.rMin && g < hr.gMax && b < hr.bMax) return 2;

  const ro = o.rainOrange;
  const ry = o.rainYellow;
  const rg = o.rainGreen;
  const rb = o.rainBlue;

  // oranžová, žltá, zelená, modrá – všetko klasický dážď
  if (
    (r > ro.rMin && g >= ro.gMin && g < ro.gMax && b < ro.bMax) ||
    (r > ry.rMin && g > ry.gMin && b < ry.bMax) ||
    (g > rg.gMin && g >= r + rg.gLeadMin && g > b + rg.bLeadMin) ||
    (b > rb.bMin && b >= g + rb.bLeadMin && b > r + rb.rLeadMin)
  )
    return 1;

  return 0;
}

type RainViewerMaps = {
  host: string;
  radar?: { past?: { time: number; path: string }[] };
};

/** Zoznam dostupných radarových snímkov (časy v ms) za posledné ~2 hodiny. */
export async function fetchPrecipFrames(): Promise<number[]> {
  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    if (!res.ok) return [];
    const maps = (await res.json()) as RainViewerMaps;
    return (maps.radar?.past ?? []).map((f) => f.time * 1000);
  } catch {
    return [];
  }
}

/**
 * Stiahne radarový snímok a prevedie ho na mriežku intenzity.
 * Bez parametra vráti najnovší snímok, inak najbližší snímok k času `atTime`.
 *
 * `classifyOptions` umožňuje zmeniť prahy klasifikácie pixelov (napr. admin panel).
 */
export type PrecipBBox = { minLat: number; maxLat: number; minLon: number; maxLon: number };

export async function fetchPrecipGrid(
  atTime?: number,
  classifyOptions?: PrecipClassifyOptions,
  bbox: PrecipBBox = BBOX,
): Promise<PrecipGrid | null> {
  if (typeof document === "undefined") return null;
  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    if (!res.ok) return null;
    const maps = (await res.json()) as RainViewerMaps;
    const past = maps.radar?.past ?? [];
    if (!past.length) return null;
    const frame =
      atTime == null
        ? past[past.length - 1]
        : past.reduce((best, f) =>
            Math.abs(f.time * 1000 - atTime) < Math.abs(best.time * 1000 - atTime) ? f : best,
          );

    const x0 = Math.floor(lonToPx(bbox.minLon) / TILE);
    const x1 = Math.floor(lonToPx(bbox.maxLon) / TILE);
    const y0 = Math.floor(latToPx(bbox.maxLat) / TILE);
    const y1 = Math.floor(latToPx(bbox.minLat) / TILE);
    const width = (x1 - x0 + 1) * TILE;
    const height = (y1 - y0 + 1) * TILE;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    const jobs: Promise<void>[] = [];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const url = `${maps.host}${frame.path}/${TILE}/${ZOOM}/${tx}/${ty}/2/0_0.png`;
        jobs.push(
          loadTile(url).then((img) => {
            if (img) ctx.drawImage(img, (tx - x0) * TILE, (ty - y0) * TILE);
          }),
        );
      }
    }
    await Promise.all(jobs);

    let pixels: ImageData;
    try {
      pixels = ctx.getImageData(0, 0, width, height);
    } catch {
      return null; // canvas bez CORS
    }

    const cols = Math.floor(width / STEP);
    const rows = Math.floor(height / STEP);
    const levels = new Uint8Array(cols * rows);
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        // maximum z bloku STEP×STEP, aby sa nestratili jadrá zrážok
        let best = 0;
        for (let dy = 0; dy < STEP; dy++) {
          const py = ry * STEP + dy;
          for (let dx = 0; dx < STEP; dx++) {
            const px = rx * STEP + dx;
            const i = (py * width + px) * 4;
            const v = classifyPrecipPixel(
              pixels.data[i],
              pixels.data[i + 1],
              pixels.data[i + 2],
              pixels.data[i + 3],
              classifyOptions,
            );
            if (v > best) best = v;
          }
        }
        levels[ry * cols + rx] = best;
      }
    }

    const originX = x0 * TILE;
    const originY = y0 * TILE;
    return {
      levels,
      cols,
      rows,
      latOf: (row: number) => pxToLat(originY + (row + 0.5) * STEP),
      lonOf: (col: number) => pxToLon(originX + (col + 0.5) * STEP),
      time: frame.time * 1000,
    };
  } catch {
    return null;
  }
}

/** Veľkosť jednej bunky mriežky v km (približne, na výpočet plochy). */
export function cellSizeKm(lat: number): { w: number; h: number } {
  const metersPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** ZOOM;
  const km = (metersPerPx * STEP) / 1000;
  return { w: km, h: km };
}
