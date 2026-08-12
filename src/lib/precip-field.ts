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

export type PrecipLevel = 1 | 2 | 3 | 4 | 5;

export const PRECIP_LEVELS: Record<
  PrecipLevel,
  { label: string; color: string; dbz: string }
> = {
  1: { label: "Slabé zrážky", color: "#67e8f9", dbz: "do ~20 dBZ" },
  2: { label: "Dážď", color: "#38bdf8", dbz: "~20–30 dBZ" },
  3: { label: "Výdatný dážď", color: "#4ade80", dbz: "~30–40 dBZ" },
  4: { label: "Silný dážď / prehánky", color: "#facc15", dbz: "~40–50 dBZ" },
  5: { label: "Prívalový dážď, možné krúpy", color: "#f43f5e", dbz: "nad ~50 dBZ" },
};

export type PrecipGrid = {
  /** intenzita 0–5 pre každú bunku mriežky */
  levels: Uint8Array;
  cols: number;
  rows: number;
  /** prevod indexu mriežky na zemepisné súradnice */
  latOf: (row: number) => number;
  lonOf: (col: number) => number;
  /** čas snímku (ms) */
  time: number;
};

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
 * Farebná schéma RainViewer č. 2 (Universal Blue-Green-Red):
 * modrá → zelená → žltá → oranžová/červená → fialová.
 * Pixely mimo tejto palety (napr. béžová maska pokrytia radaru,
 * polopriehľadné okraje dlaždíc) sa ignorujú.
 */
export function classifyPrecipPixel(r: number, g: number, b: number, a: number): number {
  // priehľadné a takmer priehľadné pixely = okraje dlaždíc / maska, nie zrážky
  if (a < 200) return 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 70) return 0;
  // sivé/béžové odtiene (maska pokrytia, nie zrážky)
  if (max - min < 60) return 0;
  // fialová / purpurová – extrémna intenzita
  if (r > 110 && b > 110 && g < Math.min(r, b) - 60) return 5;
  // sýta červená – prívalový dážď
  if (r > 180 && g < 80 && b < 80) return 5;
  // oranžová
  if (r > 180 && g >= 80 && g < 170 && b < 90) return 4;
  // žltá
  if (r > 190 && g > 170 && b < 110) return 4;
  // zelená
  if (g > 120 && g >= r + 20 && g > b + 20) return 3;
  // modrá – slabé až mierne zrážky (svetlejšia modrá = slabšie)
  if (b > 140 && b >= g + 20 && b > r + 40) return b > 200 && g > 180 ? 1 : 2;
  return 0;
}

const classify = classifyPrecipPixel;

type RainViewerMaps = {
  host: string;
  radar?: { past?: { time: number; path: string }[] };
};

/** Stiahne najnovší radarový snímok a prevedie ho na mriežku intenzity. */
export async function fetchPrecipGrid(): Promise<PrecipGrid | null> {
  if (typeof document === "undefined") return null;
  // DEMO_START
  {
    const cols = 240, rows = 120;
    const levels = new Uint8Array(cols * rows);
    const latOf = (row: number) => BBOX.maxLat - ((row + 0.5) / rows) * (BBOX.maxLat - BBOX.minLat);
    const lonOf = (col: number) => BBOX.minLon + ((col + 0.5) / cols) * (BBOX.maxLon - BBOX.minLon);
    const blobs = [
      { lat: 48.72, lon: 19.15, r: 0.16, peak: 5 },
      { lat: 48.66, lon: 19.42, r: 0.13, peak: 4 },
      { lat: 49.02, lon: 20.3, r: 0.15, peak: 3 },
      { lat: 48.9, lon: 20.62, r: 0.1, peak: 2 },
      { lat: 48.35, lon: 21.35, r: 0.12, peak: 2 },
      { lat: 48.52, lon: 17.6, r: 0.11, peak: 1 },
    ];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const la = latOf(r), lo = lonOf(c);
        let best = 0;
        for (const b of blobs) {
          const d = Math.hypot(la - b.lat, (lo - b.lon) * 0.66);
          if (d < b.r) {
            const v = Math.round(b.peak * (1 - d / b.r) + 0.5);
            if (v > best) best = Math.min(b.peak, Math.max(1, v));
          }
        }
        levels[r * cols + c] = best;
      }
    }
    return { levels, cols, rows, latOf, lonOf, time: Date.now() };
  }
  // DEMO_END
  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    if (!res.ok) return null;
    const maps = (await res.json()) as RainViewerMaps;
    const past = maps.radar?.past ?? [];
    if (!past.length) return null;
    const frame = past[past.length - 1];

    const x0 = Math.floor(lonToPx(BBOX.minLon) / TILE);
    const x1 = Math.floor(lonToPx(BBOX.maxLon) / TILE);
    const y0 = Math.floor(latToPx(BBOX.maxLat) / TILE);
    const y1 = Math.floor(latToPx(BBOX.minLat) / TILE);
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
            const v = classify(
              pixels.data[i],
              pixels.data[i + 1],
              pixels.data[i + 2],
              pixels.data[i + 3],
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
