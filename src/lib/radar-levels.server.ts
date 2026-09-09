/**
 * Výškové radarové produkty SHMÚ a ČHMÚ (opendata):
 *  - `zmax`   – maximálna odrazivosť v stĺpci (dBZ)
 *  - `cappi`  – odrazivosť v hladine 2 km (dBZ)
 *  - `etop`   – výška vrcholu zrážkovej ozveny (km)
 *
 * Všetky sú ODIM_H5 kompozity v sférickom Mercatore, takže sa dajú čítať
 * rovnakým parserom ako existujúci radarový prekryv.
 */
import * as hdf5 from "jsfive";
import { encode as encodePng } from "fast-png";
import { dbzColor, DBZ_MIN_DRAW } from "@/lib/shmu-radar.server";

export type LevelCountry = "SK" | "CZ";
export type LevelProduct = "zmax" | "cappi" | "etop";

export type LevelGrid = {
  cols: number;
  rows: number;
  /** dBZ (zmax, cappi) alebo km (etop); NaN = bez dát */
  values: Float32Array;
  unit: "dBZ" | "km";
  bounds: { south: number; west: number; north: number; east: number };
  time: string;
};

export type LevelFrame = { file: string; time: string };

const SK_BASE = "https://opendata.shmu.sk/meteorology/weather/radar/composite/skcomp";
const CZ_BASE = "https://opendata.chmi.cz/meteorology/weather/radar/composite";

const SK_DIR: Record<LevelProduct, string> = {
  zmax: "zmax",
  cappi: "cappi2km",
  etop: "etop",
};
const CZ_DIR: Record<LevelProduct, string> = {
  zmax: "maxz",
  cappi: "pseudocappi2km",
  etop: "echotop",
};

export const LEVEL_UNIT: Record<LevelProduct, "dBZ" | "km"> = {
  zmax: "dBZ",
  cappi: "dBZ",
  etop: "km",
};

/** SHMÚ server niekedy nepošle celý TLS reťazec – pri chybe skúsime HTTP. */
async function fetchOpen(url: string): Promise<Response> {
  try {
    const res = await fetch(url);
    if (res.ok) return res;
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch {
    return fetch(url.replace("https://", "http://"));
  }
}

function fileToIso(file: string): string {
  const m = /_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\.hdf$/.exec(file);
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
}

function dayFolder(d: Date): string {
  return (
    d.getUTCFullYear().toString() +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    String(d.getUTCDate()).padStart(2, "0")
  );
}

function productUrl(country: LevelCountry, product: LevelProduct, file: string): string {
  return country === "SK"
    ? `${SK_BASE}/${SK_DIR[product]}/${file}`
    : `${CZ_BASE}/${CZ_DIR[product]}/hdf5/${file}`;
}

/** Zoznam posledných snímkov (najnovší posledný). Pre SK je `file` v tvare `deň/súbor`. */
export async function listLevelFrames(
  country: LevelCountry,
  product: LevelProduct,
  limit = 8,
): Promise<LevelFrame[]> {
  const files: string[] = [];
  if (country === "SK") {
    const now = new Date();
    for (const day of [dayFolder(new Date(now.getTime() - 86400000)), dayFolder(now)]) {
      try {
        const res = await fetchOpen(`${SK_BASE}/${SK_DIR[product]}/${day}/`);
        if (!res.ok) continue;
        const html = await res.text();
        for (const m of html.matchAll(/href="(T_[A-Z0-9_]+\d{14}\.hdf)"/g)) {
          files.push(`${day}/${m[1]}`);
        }
      } catch {
        /* deň nemusí existovať */
      }
    }
  } else {
    const res = await fetch(`${CZ_BASE}/${CZ_DIR[product]}/hdf5/`);
    if (!res.ok) throw new Error(`ČHMÚ ${product}: HTTP ${res.status}`);
    const html = await res.text();
    for (const m of html.matchAll(/href="(T_[A-Z0-9_]+\d{14}\.hdf)"/g)) files.push(m[1]);
  }
  const uniq = [...new Set(files)].sort();
  return uniq.slice(-limit).map((f) => ({ file: f, time: fileToIso(f) }));
}

/** jsfive vyhodí výnimku, ak cesta v súbore neexistuje – preto bezpečné čítanie. */
function safeGet(f: { get: (p: string) => unknown }, path: string): unknown {
  try {
    return f.get(path);
  } catch {
    return null;
  }
}

function attrs(node: unknown): Record<string, number | string> {
  return ((node as { attrs?: Record<string, number | string> } | null)?.attrs ??
    {}) as Record<string, number | string>;
}


function num(v: number | string | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Stiahne a dekóduje jeden snímok vybraného produktu. */
export async function fetchLevelGrid(
  country: LevelCountry,
  product: LevelProduct,
  file: string,
): Promise<LevelGrid> {
  const res = await fetchOpen(productUrl(country, product, file));
  if (!res.ok) throw new Error(`radar ${product}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const f = new hdf5.File(buf, "r");

  const where = attrs(safeGet(f, "where"));
  // metadáta môžu byť na úrovni datasetu aj samotných dát
  const dsWhat = attrs(safeGet(f, "dataset1/what"));
  const dataWhat = attrs(safeGet(f, "dataset1/data1/what"));
  const pick = (k: string, fb: number) =>
    num((dataWhat[k] ?? dsWhat[k]) as number | undefined, fb);
  const gain = pick("gain", product === "etop" ? 0.0708661 : 0.5);
  const offset = pick("offset", product === "etop" ? 0 : -32.5);
  const nodata = pick("nodata", -1);
  const undetect = pick("undetect", 0);

  const ds = safeGet(f, "dataset1/data1/data") as unknown as {
    shape: number[];
    value: ArrayLike<number>;
  } | null;
  if (!ds) throw new Error(`radar ${product}: chýba dataset1/data1/data`);
  const rows = ds.shape[0];
  const cols = ds.shape[1];
  const raw = ds.value;

  const unit = LEVEL_UNIT[product];
  const values = new Float32Array(rows * cols);
  for (let i = 0; i < values.length; i++) {
    const v = raw[i];
    if (v === nodata || v === undetect || v >= 254) {
      values[i] = Number.NaN;
      continue;
    }
    let val = offset + gain * v;
    // niektoré služby udávajú výšku v metroch (ČHMÚ), iné v kilometroch (SHMÚ)
    if (unit === "km" && val > 50) val /= 1000;
    if (unit === "dBZ") values[i] = val > 75 ? Number.NaN : val;
    else values[i] = val > 0 && val < 22 ? val : Number.NaN;

  }

  const defaults =
    country === "SK"
      ? { south: 46.0469, west: 13.6, north: 50.7, east: 23.8045 }
      : { south: 48.047275, west: 11.266869, north: 51.458369, east: 19.623974 };

  return {
    cols,
    rows,
    values,
    unit,
    bounds: {
      south: num(where["LL_lat"] as number, defaults.south),
      west: num(where["LL_lon"] as number, defaults.west),
      north: num(where["UL_lat"] as number, defaults.north),
      east: num(where["UR_lon"] as number, defaults.east),
    },
    time: fileToIso(file),
  };
}

function mercY(lat: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + r / 2));
}

/** Hodnota mriežky v danom bode (bilineárne najbližší pixel, NaN mimo dosahu). */
export function sampleLevel(grid: LevelGrid, lat: number, lon: number): number {
  const { bounds, cols, rows } = grid;
  if (lat < bounds.south || lat > bounds.north || lon < bounds.west || lon > bounds.east)
    return Number.NaN;
  const x = Math.round(((lon - bounds.west) / (bounds.east - bounds.west)) * (cols - 1));
  const yTop = mercY(bounds.north);
  const yBottom = mercY(bounds.south);
  const y = Math.round(((yTop - mercY(lat)) / (yTop - yBottom)) * (rows - 1));
  if (x < 0 || y < 0 || x >= cols || y >= rows) return Number.NaN;
  return grid.values[y * cols + x];
}

/** Farebná škála výšky ozveny (km). */
export function etopColor(km: number): [number, number, number] {
  const stops: { v: number; rgb: [number, number, number] }[] = [
    { v: 2, rgb: [56, 132, 255] },
    { v: 4, rgb: [56, 189, 248] },
    { v: 6, rgb: [34, 197, 94] },
    { v: 8, rgb: [250, 204, 21] },
    { v: 10, rgb: [249, 115, 22] },
    { v: 12, rgb: [244, 63, 94] },
    { v: 15, rgb: [217, 70, 239] },
  ];
  if (km <= stops[0].v) return stops[0].rgb;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (km <= b.v) {
      const t = (km - a.v) / (b.v - a.v);
      return [
        Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t),
        Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t),
        Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t),
      ];
    }
  }
  return stops[stops.length - 1].rgb;
}

/** PNG prekryv s priehľadným pozadím (rovnaký princíp ako radarový prekryv). */
export function renderLevelPng(grid: LevelGrid, scale = 2): Uint8Array {
  const w = Math.floor(grid.cols / scale);
  const h = Math.floor(grid.rows / scale);
  const out = new Uint8Array(w * h * 4);
  const isHeight = grid.unit === "km";
  const minDraw = isHeight ? 0.5 : DBZ_MIN_DRAW;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = Number.NaN;
      for (let dy = 0; dy < scale; dy++) {
        const sy = y * scale + dy;
        if (sy >= grid.rows) break;
        for (let dx = 0; dx < scale; dx++) {
          const sx = x * scale + dx;
          if (sx >= grid.cols) break;
          const v = grid.values[sy * grid.cols + sx];
          if (Number.isFinite(v) && (!Number.isFinite(best) || v > best)) best = v;
        }
      }
      if (!Number.isFinite(best) || best < minDraw) continue;
      const [r, g, b] = isHeight ? etopColor(best) : dbzColor(best);
      const o = (y * w + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = isHeight
        ? Math.round(Math.min(1, 0.55 + best / 20) * 255)
        : Math.round(Math.min(1, 0.6 + (best - DBZ_MIN_DRAW) / 32) * 255);
    }
  }
  return encodePng({ width: w, height: h, data: out, channels: 4, depth: 8 });
}
