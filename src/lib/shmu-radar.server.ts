/**
 * Čítanie otvorených radarových dát SHMÚ (opendata.shmu.sk).
 * Kompozit `zmax` je ODIM_H5 (HDF5) s maticou odrazivosti v dBZ.
 * Mriežka je v sférickom Mercatore, teda priamo kompatibilná s mapou (EPSG:3857),
 * preto stačí pixely prefarbiť a vrátiť ako PNG prekryv.
 */
import * as hdf5 from "jsfive";
import { encode as encodePng } from "fast-png";

const BASE = "https://opendata.shmu.sk/meteorology/weather/radar/composite/skcomp";
export const SHMU_PRODUCT = "zmax";

/**
 * Server SHMÚ neposiela úplný certifikačný reťazec, takže niektoré runtime
 * prostredia HTTPS odmietnu. Skúsime HTTPS a pri chybe TLS spadneme na HTTP
 * (ide o verejné, needitovateľné dátové súbory).
 */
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

export type ShmuFrameMeta = {
  /** názov súboru na opendata */
  file: string;
  /** čas snímku v ISO (UTC) */
  time: string;
};

export type ShmuGrid = {
  cols: number;
  rows: number;
  /** dBZ hodnoty, NaN = bez dát */
  dbz: Float32Array;
  bounds: { south: number; west: number; north: number; east: number };
  time: string;
};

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

/** Zoznam posledných dostupných snímkov (najnovší je posledný v poli). */
export async function listShmuFrames(limit = 8): Promise<ShmuFrameMeta[]> {
  const now = new Date();
  const days = [dayFolder(new Date(now.getTime() - 86400000)), dayFolder(now)];
  const files: string[] = [];
  for (const day of days) {
    try {
      const res = await fetchOpen(`${BASE}/${SHMU_PRODUCT}/${day}/`);
      if (!res.ok) continue;
      const html = await res.text();
      for (const m of html.matchAll(/href="(T_[A-Z0-9_]+\d{14}\.hdf)"/g)) {
        files.push(`${day}/${m[1]}`);
      }
    } catch {
      /* deň nemusí existovať */
    }
  }
  files.sort();
  return files.slice(-limit).map((f) => ({ file: f, time: fileToIso(f) }));
}

function attrs(node: unknown): Record<string, number | string> {
  return ((node as { attrs?: Record<string, number | string> } | null)?.attrs ??
    {}) as Record<string, number | string>;
}

function num(v: number | string | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Stiahne a dekóduje jeden snímok na mriežku dBZ. */
export async function fetchShmuGrid(file: string): Promise<ShmuGrid> {
  const res = await fetchOpen(`${BASE}/${SHMU_PRODUCT}/${file}`);
  if (!res.ok) throw new Error(`SHMÚ radar: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const f = new hdf5.File(buf, "r");

  const where = attrs(f.get("where"));
  const what = attrs(f.get("dataset1/what"));
  const gain = num(what["gain"] as number, 0.5);
  const offset = num(what["offset"] as number, -32.5);
  const nodata = num(what["nodata"] as number, -1);
  const undetect = num(what["undetect"] as number, 0);

  const ds = f.get("dataset1/data1/data") as unknown as {
    shape: number[];
    value: ArrayLike<number>;
  } | null;
  if (!ds) throw new Error("SHMÚ radar: chýba dataset1/data1/data");
  const rows = ds.shape[0];
  const cols = ds.shape[1];
  const raw = ds.value;

  const dbz = new Float32Array(rows * cols);
  for (let i = 0; i < dbz.length; i++) {
    const v = raw[i];
    // mimo dosahu radaru je maximum stupnice (255) – nekreslíme ho
    if (v === nodata || v === undetect || v >= 254) {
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
      south: num(where["LL_lat"] as number, 46.0469),
      west: num(where["LL_lon"] as number, 13.6),
      north: num(where["UL_lat"] as number, 50.7),
      east: num(where["UR_lon"] as number, 23.8045),
    },
    time: fileToIso(file),
  };
}

/** Farebná škála odrazivosti (dBZ) – zladená s mapou zrážok. */
const DBZ_STOPS: { dbz: number; rgb: [number, number, number] }[] = [
  { dbz: 15, rgb: [56, 132, 255] },
  { dbz: 25, rgb: [56, 189, 248] },
  { dbz: 35, rgb: [34, 197, 94] },
  { dbz: 42, rgb: [250, 204, 21] },
  { dbz: 48, rgb: [249, 115, 22] },
  { dbz: 55, rgb: [244, 63, 94] },
  { dbz: 62, rgb: [217, 70, 239] },
];

export function dbzColor(dbz: number): [number, number, number] {
  if (dbz <= DBZ_STOPS[0].dbz) return DBZ_STOPS[0].rgb;
  for (let i = 1; i < DBZ_STOPS.length; i++) {
    const a = DBZ_STOPS[i - 1];
    const b = DBZ_STOPS[i];
    if (dbz <= b.dbz) {
      const t = (dbz - a.dbz) / (b.dbz - a.dbz);
      return [
        Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t),
        Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t),
        Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t),
      ];
    }
  }
  return DBZ_STOPS[DBZ_STOPS.length - 1].rgb;
}

/** Minimálna odrazivosť, ktorú ešte kreslíme (slabšie echo je väčšinou šum/clutter). */
export const DBZ_MIN_DRAW = 12;

/**
 * Vykreslí mriežku do PNG s priehľadným pozadím.
 * `scale` > 1 znamená zmenšenie (napr. 2 = polovičné rozlíšenie).
 */
export function renderShmuPng(grid: ShmuGrid, scale = 2): Uint8Array {
  const w = Math.floor(grid.cols / scale);
  const h = Math.floor(grid.rows / scale);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // maximum z bloku, aby sa pri zmenšení nestratili jadrá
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
      // slabé echo je jemnejšie, silné plne kryje
      out[o + 3] = Math.round(Math.min(1, 0.45 + (best - DBZ_MIN_DRAW) / 40) * 255);
    }
  }
  return encodePng({ width: w, height: h, data: out, channels: 4, depth: 8 });
}
