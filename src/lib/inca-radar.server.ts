/**
 * Zrážkové pole INCA (GeoSphere Austria). Rakúsko nemá otvorený radarový
 * kompozit, preto používame analyzované/nowcastované 15-minútové zrážky
 * v rozlíšení 1 km. Súbory sú NetCDF-4 (HDF5), takže ich vieme dekódovať
 * rovnako ako radarové snímky ČHMÚ a prekresliť na PNG prekryv mapy.
 */
import * as hdf5 from "jsfive";
import { encode as encodePng } from "fast-png";
import { INCA_BOUNDS } from "@/lib/at-radar-bounds";

const BASE = "https://dataset.api.hub.geosphere.at/v1/grid/forecast/nowcast-v1-15min-1km";
const META = `${BASE}/metadata`;
const BBOX = "46.3,9.4,49.1,17.2";

export type IncaFrameMeta = { file: string; time: string };

export type IncaGrid = {
  /** hodnoty zrážok v mm/15 min v poradí riadkov mriežky */
  values: Float32Array;
  lat: Float32Array;
  lon: Float32Array;
  cols: number;
  rows: number;
  time: string;
};

/** Zoznam posledných dostupných referenčných časov (najnovší je posledný). */
export async function listIncaFrames(limit = 6): Promise<IncaFrameMeta[]> {
  const res = await fetch(META, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`GeoSphere INCA: HTTP ${res.status}`);
  const meta = (await res.json()) as { available_forecast_reftimes?: string[] };
  const times = (meta.available_forecast_reftimes ?? []).slice(0, limit).reverse();
  return times.map((t) => ({ file: t, time: new Date(t).toISOString() }));
}

function values(node: unknown): ArrayLike<number> {
  const value = (node as { value?: ArrayLike<number> } | null)?.value;
  if (!value) throw new Error("INCA: chýbajú dáta v súbore");
  return value;
}

/** Stiahne a dekóduje analyzovanú (leadtime 0) zrážkovú mriežku pre daný čas. */
export async function fetchIncaGrid(reftime?: string): Promise<IncaGrid> {
  const url = new URL(BASE);
  url.searchParams.set("parameters", "rr");
  url.searchParams.set("bbox", BBOX);
  url.searchParams.set("output_format", "netcdf");
  if (reftime) url.searchParams.set("forecast_reftime", reftime);

  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`GeoSphere INCA: HTTP ${res.status}`);
  const f = new hdf5.File(await res.arrayBuffer(), "r");

  const rrNode = f.get("rr") as unknown as { shape: number[]; value: ArrayLike<number> } | null;
  if (!rrNode) throw new Error("INCA: chýba premenná rr");
  const [, rows, cols] = rrNode.shape;
  const cells = rows * cols;

  const raw = rrNode.value;
  const out = new Float32Array(cells);
  // hodnoty sú v stotinách mm za 15 minút
  for (let i = 0; i < cells; i++) {
    const v = raw[i];
    out[i] = Number.isFinite(v) && v > 0 ? v / 100 : 0;
  }

  const lat = Float32Array.from(values(f.get("lat")) as ArrayLike<number>);
  const lon = Float32Array.from(values(f.get("lon")) as ArrayLike<number>);

  return {
    values: out,
    lat,
    lon,
    cols,
    rows,
    time: reftime ? new Date(reftime).toISOString() : new Date().toISOString(),
  };
}

/** Farebná škála pre intenzitu zrážok (mm za 15 minút). */
function rainColor(mm: number): [number, number, number] {
  if (mm >= 8) return [168, 32, 200];
  if (mm >= 5) return [214, 30, 60];
  if (mm >= 3) return [242, 106, 32];
  if (mm >= 1.8) return [244, 176, 40];
  if (mm >= 1) return [242, 226, 62];
  if (mm >= 0.5) return [72, 196, 90];
  if (mm >= 0.2) return [42, 148, 214];
  return [60, 100, 200];
}

/** najnižšia zobrazovaná intenzita */
export const RAIN_MIN_DRAW = 0.05;

/**
 * Prevzorkuje lambertovskú mriežku na obdĺžnik v zemepisných súradniciach
 * a vykreslí ju do PNG s priehľadným pozadím.
 */
export function renderIncaPng(grid: IncaGrid, width = 900, height = 420): Uint8Array {
  const { south, west, north, east } = INCA_BOUNDS;
  const best = new Float32Array(width * height);
  const cells = grid.rows * grid.cols;

  for (let i = 0; i < cells; i++) {
    const v = grid.values[i];
    if (v < RAIN_MIN_DRAW) continue;
    const px = Math.round(((grid.lon[i] - west) / (east - west)) * (width - 1));
    const py = Math.round(((north - grid.lat[i]) / (north - south)) * (height - 1));
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    // mierne rozšírenie bunky, aby v mriežke nezostávali diery
    for (let dy = 0; dy <= 1; dy++) {
      const y = py + dy;
      if (y >= height) break;
      for (let dx = 0; dx <= 1; dx++) {
        const x = px + dx;
        if (x >= width) break;
        const o = y * width + x;
        if (v > best[o]) best[o] = v;
      }
    }
  }

  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < best.length; i++) {
    const v = best[i];
    if (v < RAIN_MIN_DRAW) continue;
    const [r, g, b] = rainColor(v);
    const o = i * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = Math.round(Math.min(1, 0.55 + v / 4) * 255);
  }

  return encodePng({ width, height, data, channels: 4, depth: 8 });
}
