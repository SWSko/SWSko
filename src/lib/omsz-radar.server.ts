/**
 * Národný radarový kompozit HungaroMet (OMSZ) z otvorených dát odp.met.hu.
 * Súbory: radar_composite-refl2D-YYYYMMDD_HHMM.nc.zip (NetCDF3, 5-minútový krok).
 * Hodnoty: dBZ = raw / 2 - 32, 255 = chýbajúce dáta.
 */
import { unzipSync } from "fflate";
import { encode as encodePng } from "fast-png";
import { dbzColor, DBZ_MIN_DRAW } from "@/lib/shmu-radar.server";

const BASE = "https://odp.met.hu/weather/radar/composite/nc/refl2D/";
const FILE_RE = /radar_composite-refl2D-(\d{8})_(\d{4})\.nc\.zip/g;

export type OmszFrame = { file: string; time: string };

/** Plný rozsah maďarského kompozitu (lat/lon mriežka). */
export const OMSZ_BOUNDS = { south: 44.004, west: 13.5, north: 50.5, east: 25.5 };

function frameTime(file: string): string {
  const m = /-(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})\.nc\.zip$/.exec(file);
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z`;
}

/** Posledné dostupné snímky (z adresárového výpisu). */
export async function listOmszFrames(limit = 12): Promise<OmszFrame[]> {
  const res = await fetch(BASE, { headers: { accept: "text/html" } });
  if (!res.ok) throw new Error(`odp.met.hu ${res.status}`);
  const html = await res.text();
  const names = new Set<string>();
  for (const m of html.matchAll(FILE_RE)) names.add(m[0]);
  return [...names]
    .sort()
    .slice(-limit)
    .map((file) => ({ file, time: frameTime(file) }));
}

export type OmszGrid = {
  time: string;
  cols: number;
  rows: number;
  lat1: number;
  lon1: number;
  dx: number;
  dy: number;
  raw: Uint8Array;
};

// ---------- minimálny NetCDF3 parser (len to, čo potrebujeme) ----------
function pad4(n: number) {
  return n + ((4 - (n % 4)) % 4);
}

function parseNetcdf(buf: Uint8Array): OmszGrid {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 4; // magic "CDF\x01"
  p += 4; // numrecs

  const i32 = () => {
    const v = dv.getInt32(p);
    p += 4;
    return v;
  };
  const name = () => {
    const n = i32();
    const s = new TextDecoder().decode(buf.subarray(p, p + n));
    p += pad4(n);
    return s;
  };
  const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 4, 6: 8 };
  const skipAttrs = () => {
    const tag = i32();
    const n = i32();
    if (tag === 0) return;
    for (let i = 0; i < n; i++) {
      name();
      const ty = i32();
      const cnt = i32();
      p += pad4(cnt * (TYPE_SIZE[ty] ?? 1));
    }
  };

  // dimenzie
  const dimTag = i32();
  const dimCount = i32();
  const dims: number[] = [];
  if (dimTag !== 0) {
    for (let i = 0; i < dimCount; i++) {
      name();
      dims.push(i32());
    }
  }
  skipAttrs(); // globálne atribúty

  const varTag = i32();
  const varCount = i32();
  const scalars: Record<string, number> = {};
  let refl: { off: number; rows: number; cols: number } | null = null;
  const offsets: { nm: string; off: number; size: number; shape: number[] }[] = [];
  if (varTag !== 0) {
    for (let i = 0; i < varCount; i++) {
      const nm = name();
      const nd = i32();
      const shape: number[] = [];
      for (let j = 0; j < nd; j++) shape.push(dims[i32()] ?? 0);
      skipAttrs();
      i32(); // type
      const size = i32();
      const off = i32();
      offsets.push({ nm, off, size, shape });
      if (nm === "refl2D" && shape.length === 2) {
        refl = { off, rows: shape[0], cols: shape[1] };
      }
    }
  }
  for (const v of offsets) {
    if (v.shape.length === 0) scalars[v.nm] = dv.getFloat32(v.off);
  }
  if (!refl) throw new Error("refl2D chýba");

  const gm = offsets.find((v) => v.nm === "GMTime");
  let time = new Date().toISOString();
  if (gm) {
    const s = new TextDecoder().decode(buf.subarray(gm.off, gm.off + gm.size)).trim();
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(s);
    if (m) time = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z`;
  }

  return {
    time,
    rows: refl.rows,
    cols: refl.cols,
    lat1: scalars["La1"] ?? OMSZ_BOUNDS.north,
    lon1: scalars["Lo1"] ?? OMSZ_BOUNDS.west,
    dx: scalars["Dx"] ?? 0.0125,
    dy: scalars["Dy"] ?? 0.008,
    raw: buf.subarray(refl.off, refl.off + refl.rows * refl.cols),
  };
}

/** Stiahne a rozbalí jeden snímok; bez `file` zoberie najnovší dostupný. */
export async function fetchOmszGrid(file?: string): Promise<OmszGrid> {
  let target = file;
  if (!target) {
    const frames = await listOmszFrames(3);
    target = frames.at(-1)?.file;
    if (!target) throw new Error("žiadny snímok");
  }
  const res = await fetch(`${BASE}${target}`);
  if (!res.ok) throw new Error(`odp.met.hu ${res.status}`);
  const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
  const entry = Object.values(zip)[0];
  if (!entry) throw new Error("prázdny archív");
  return parseNetcdf(entry);
}

export function sampleOmszDbz(grid: OmszGrid, lat: number, lon: number): number {
  const row = Math.floor((grid.lat1 - lat) / grid.dy);
  const col = Math.floor((lon - grid.lon1) / grid.dx);
  if (row < 0 || col < 0 || row >= grid.rows || col >= grid.cols) return Number.NaN;
  const v = grid.raw[row * grid.cols + col];
  if (v === undefined || v === 255) return Number.NaN;
  return v / 2 - 32;
}

function latToMercY(lat: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + r / 2));
}

/** Priehľadné PNG s odrazivosťou vo výreze `viewBounds`. */
export function renderOmszPng(
  grid: OmszGrid,
  width = 1200,
  mode: "mercator" | "equirect" = "mercator",
  viewBounds: { south: number; west: number; north: number; east: number } = OMSZ_BOUNDS,
): Uint8Array {
  const b = viewBounds;
  const merc = mode === "mercator";
  const yTop = merc ? latToMercY(b.north) : b.north;
  const yBottom = merc ? latToMercY(b.south) : b.south;
  const lonSpan = b.east - b.west;
  const height = Math.max(
    1,
    Math.round((width * (yTop - yBottom)) / (merc ? (lonSpan * Math.PI) / 180 : lonSpan)),
  );
  const out = new Uint8Array(width * height * 4);

  for (let py = 0; py < height; py++) {
    const my = yTop - ((py + 0.5) / height) * (yTop - yBottom);
    const lat = merc ? (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * (180 / Math.PI) : my;
    for (let px = 0; px < width; px++) {
      const lon = b.west + ((px + 0.5) / width) * lonSpan;
      const v = sampleOmszDbz(grid, lat, lon);
      if (!Number.isFinite(v) || v < DBZ_MIN_DRAW) continue;
      const [r, g, bl] = dbzColor(v);
      const o = (py * width + px) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = bl;
      out[o + 3] = Math.round(Math.min(1, 0.6 + (v - DBZ_MIN_DRAW) / 32) * 255);
    }
  }

  return encodePng({ width, height, data: out, channels: 4, depth: 8 });
}
