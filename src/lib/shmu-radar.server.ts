/**
 * Čítanie otvorených radarových dát SHMÚ (opendata.shmu.sk).
 * Kompozity `cappi2km` (odrazivosť v hladine 2 km – bližšie k zrážkam pri zemi) a `zmax`
 * (maximum odrazivosti v stĺpci – zvýrazní jadrá búrok) sú ODIM_H5 (HDF5) s maticou dBZ.
 * Mriežka je v sférickom Mercatore, teda priamo kompatibilná s mapou (EPSG:3857),
 * preto stačí pixely prefarbiť a vrátiť ako PNG prekryv.
 */
import { dbzColor } from "@/lib/dbz-colors";
import * as hdf5 from "jsfive";
import { encode as encodePng } from "fast-png";

export const SHMU_RADAR_BASE =
  "https://opendata.shmu.sk/meteorology/weather/radar/composite/skcomp";
export type ShmuProduct = "cappi2km" | "zmax";
/** Predvolený produkt: CAPPI 2 km lepšie zodpovedá zrážkam pri zemi. */
export const SHMU_DEFAULT_PRODUCT: ShmuProduct = "cappi2km";

export function parseShmuProduct(v: string | null | undefined): ShmuProduct {
  return v === "zmax" ? "zmax" : SHMU_DEFAULT_PRODUCT;
}

/** Produkt podľa názvu súboru: T_PANV… = CAPPI 2 km, T_PABV… = maximum (zmax). */
export function productOfFile(file: string): ShmuProduct {
  return /\/T_PANV/.test(file) ? "cappi2km" : "zmax";
}

/**
 * Server SHMÚ neposiela úplný certifikačný reťazec, takže niektoré runtime
 * prostredia HTTPS odmietnu. Skúsime HTTPS a pri chybe TLS spadneme na HTTP
 * (ide o verejné, needitovateľné dátové súbory).
 */
export async function fetchOpen(url: string, timeoutMs = 10_000): Promise<Response> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) return res;
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch {
    return fetch(url.replace("https://", "http://"), {
      signal: AbortSignal.timeout(timeoutMs),
    });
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

/** Súbory jedného dňa; priečinok, ktorý ešte nevznikol, je prázdny deň. */
async function listShmuDay(product: ShmuProduct, day: string): Promise<string[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetchOpen(`${SHMU_RADAR_BASE}/${product}/${day}/`, 5000);
      if (res.status === 404) return [];
      if (!res.ok) throw new Error(`SHMÚ radar: HTTP ${res.status}`);
      const html = await res.text();
      return [...html.matchAll(/href="(T_[A-Z0-9_]+\d{14}\.hdf)"/g)].map((m) => `${day}/${m[1]}`);
    } catch (e) {
      if (attempt) throw e;
    }
  }
}

/**
 * Zoznam posledných dostupných snímkov (najnovší je posledný v poli). Keď sa nepodarí načítať
 * dnešok, vyhodí chybu – inak by sa včerajšie snímky tvárili ako aktuálne.
 */
export async function listShmuFrames(
  limit = 8,
  product: ShmuProduct = SHMU_DEFAULT_PRODUCT,
): Promise<ShmuFrameMeta[]> {
  const now = new Date();
  const [yesterday, today] = await Promise.all([
    listShmuDay(product, dayFolder(new Date(now.getTime() - 86400000))).catch(() => []),
    listShmuDay(product, dayFolder(now)),
  ]);
  const files = [...yesterday, ...today].sort();
  return files.slice(-limit).map((f) => ({ file: f, time: fileToIso(f) }));
}

/** Snímky medzi dvoma časmi (v ms, vrátane); SHMÚ ich drží približne mesiac. */
export async function listShmuFramesBetween(
  from: number,
  to: number,
  product: ShmuProduct = SHMU_DEFAULT_PRODUCT,
): Promise<ShmuFrameMeta[]> {
  const days: string[] = [];
  for (let d = Math.floor(from / 86400000) * 86400000; d <= to; d += 86400000)
    days.push(dayFolder(new Date(d)));
  const files = (await Promise.all(days.map((day) => listShmuDay(product, day)))).flat().sort();
  return files
    .map((f) => ({ file: f, time: fileToIso(f) }))
    .filter((f) => Date.parse(f.time) >= from && Date.parse(f.time) <= to);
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

/** Stiahne a dekóduje jeden snímok na mriežku dBZ. */
export async function fetchShmuGrid(file: string): Promise<ShmuGrid> {
  const res = await fetchOpen(`${SHMU_RADAR_BASE}/${productOfFile(file)}/${file}`);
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

/** Minimálna odrazivosť, ktorú ešte kreslíme (slabšie echo je väčšinou šum/clutter). */
export const DBZ_MIN_DRAW = 12;
/** Snímky SHMÚ kreslíme od rovnakej hodnoty ako web SHMÚ (aj slabé modré echo). */
export const SHMU_MIN_DRAW = 0;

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
      if (!Number.isFinite(best) || best < SHMU_MIN_DRAW) continue;
      const [r, g, b] = dbzColor(best);
      const o = (y * w + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255; // priehľadnosť by na tmavej mape menila odtieň stupnice
    }
  }
  return encodePng({ width: w, height: h, data: out, channels: 4, depth: 8 });
}
