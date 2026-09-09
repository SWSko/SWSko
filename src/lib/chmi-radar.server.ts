/**
 * Čítanie otvorených radarových dát ČHMÚ (opendata.chmi.cz).
 * Kompozit `maxz` je ODIM_H5 (HDF5) v sférickom Mercatore, rovnako ako slovenský,
 * takže dekódovanú mriežku vieme prekresliť na PNG prekryv mapy.
 */
import * as hdf5 from "jsfive";
import { dbzColor, DBZ_MIN_DRAW } from "@/lib/shmu-radar.server";

const BASE = "https://opendata.chmi.cz/meteorology/weather/radar/composite/maxz/hdf5";

export type ChmiFrameMeta = { file: string; time: string };

export type ChmiGrid = {
  cols: number;
  rows: number;
  dbz: Float32Array;
  bounds: { south: number; west: number; north: number; east: number };
  time: string;
};

/** Približný rozsah českého kompozitu (fallback, ak chýbajú atribúty). */
export const CHMI_RADAR_BOUNDS = {
  south: 48.047275,
  west: 11.266869,
  north: 51.458369,
  east: 19.623974,
};

function fileToIso(file: string): string {
  const m = /_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\.hdf$/.exec(file);
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
}

function attrs(node: unknown): Record<string, number | string> {
  return ((node as { attrs?: Record<string, number | string> } | null)?.attrs ?? {}) as Record<
    string,
    number | string
  >;
}

function num(v: number | string | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Zoznam posledných dostupných snímkov (najnovší je posledný v poli). */
export async function listChmiFrames(limit = 8): Promise<ChmiFrameMeta[]> {
  const res = await fetch(`${BASE}/`);
  if (!res.ok) throw new Error(`ČHMÚ radar: HTTP ${res.status}`);
  const html = await res.text();
  const files: string[] = [];
  for (const m of html.matchAll(/href="(T_[A-Z0-9_]+\d{14}\.hdf)"/g)) files.push(m[1]);
  files.sort();
  return files.slice(-limit).map((f) => ({ file: f, time: fileToIso(f) }));
}

/** Stiahne a dekóduje jeden snímok na mriežku dBZ. */
export async function fetchChmiGrid(file: string): Promise<ChmiGrid> {
  const res = await fetch(`${BASE}/${file}`);
  if (!res.ok) throw new Error(`ČHMÚ radar: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const f = new hdf5.File(buf, "r");

  const where = attrs(f.get("where"));
  const what = attrs(f.get("dataset1/data1/what"));
  const gain = num(what["gain"] as number, 0.5);
  const offset = num(what["offset"] as number, -32);
  const nodata = num(what["nodata"] as number, 255);
  const undetect = num(what["undetect"] as number, 0);

  const ds = f.get("dataset1/data1/data") as unknown as {
    shape: number[];
    value: ArrayLike<number>;
  } | null;
  if (!ds) throw new Error("ČHMÚ radar: chýba dataset1/data1/data");
  const rows = ds.shape[0];
  const cols = ds.shape[1];
  const raw = ds.value;

  const dbz = new Float32Array(rows * cols);
  for (let i = 0; i < dbz.length; i++) {
    const v = raw[i];
    if (v === nodata || v === undetect) {
      dbz[i] = Number.NaN;
      continue;
    }
    const d = offset + gain * v;
    dbz[i] = d > 75 ? Number.NaN : d;
  }

  return {
    cols,
    rows,
    dbz,
    bounds: {
      south: num(where["LL_lat"] as number, CHMI_RADAR_BOUNDS.south),
      west: num(where["LL_lon"] as number, CHMI_RADAR_BOUNDS.west),
      north: num(where["UL_lat"] as number, CHMI_RADAR_BOUNDS.north),
      east: num(where["UR_lon"] as number, CHMI_RADAR_BOUNDS.east),
    },
    time: fileToIso(file),
  };
}

/** Vykreslí mriežku do PNG s priehľadným pozadím (rovnaká škála ako slovenský radar). */
export function renderChmiPng(grid: ChmiGrid, scale = 1): Uint8Array {
  // Import až tu, aby sa kodér nenačítal pri obyčajnom čítaní metadát.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return renderInternal(grid, scale);
}

import { encode as encodePng } from "fast-png";

function renderInternal(grid: ChmiGrid, scale: number): Uint8Array {
  const w = Math.max(1, Math.floor(grid.cols / scale));
  const h = Math.max(1, Math.floor(grid.rows / scale));
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = Number.NaN;
      for (let dy = 0; dy < scale; dy++) {
        const sy = y * scale + dy;
        if (sy >= grid.rows) break;
        for (let dx = 0; dx < scale; dx++) {
          const sx = x * scale + dx;
          if (sx >= grid.cols) break;
          const v = grid.dbz[sy * grid.cols + sx];
          if (Number.isFinite(v) && (!Number.isFinite(best) || v > best)) best = v;
        }
      }
      if (!Number.isFinite(best) || best < DBZ_MIN_DRAW) continue;
      const [r, g, b] = dbzColor(best);
      const o = (y * w + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = Math.round(Math.min(1, 0.6 + (best - DBZ_MIN_DRAW) / 32) * 255);
    }
  }
  return encodePng({ width: w, height: h, data: out, channels: 4, depth: 8 });
}
