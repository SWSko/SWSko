/**
 * Celoeurópsky radarový kompozit OPERA (EUMETNET / RODEO, MeteoGate).
 * Zdroj: verejný S3 archív `openradar-24h` (CC BY 4.0), produkt COMP DBZH.
 *
 * Súbory sú Cloud-Optimized GeoTIFF (float32, deflate, dlaždice 512) v projekcii
 * Lambert Azimuthal Equal Area. Server ich dekóduje a prekreslí do Web Mercator PNG,
 * aby sa dali použiť ako prekryv Leaflet mapy.
 */
import { encode as encodePng } from "fast-png";
import { dbzColor } from "@/lib/dbz-colors";
import { DBZ_MIN_DRAW } from "@/lib/shmu-radar.server";

/**
 * Od výpadku MeteoGate (11.–12. 11. 2026) EUMETNET publikuje kompozit do záložného
 * úložiska na ECMWF; pôvodné CloudFerro je prázdne. Skúšame obe – ak sa EUMETNET
 * vráti na CloudFerro, radar pôjde ďalej bez zmeny kódu.
 */
const BUCKETS = [
  "https://object-store.os-api.cci1.ecmwf.int/openradar-24h-backup",
  "https://s3.waw3-1.cloudferro.com/openradar-24h",
];

export type OperaFrame = { file: string; time: string };

/** Výrez mapy pre celoeurópsky pohľad. */
export const OPERA_VIEW_BOUNDS = { south: 33, west: -18, north: 71.5, east: 45 };

// ---------- LAEA (WGS84, lat_0=55, lon_0=10, x_0=1950000, y_0=-2100000) ----------
const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const E = Math.sqrt(E2);
const LAT0 = (55 * Math.PI) / 180;
const LON0 = (10 * Math.PI) / 180;

function qAuth(phi: number): number {
  const s = Math.sin(phi);
  return (1 - E2) * (s / (1 - E2 * s * s) - (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
}
const QP = qAuth(Math.PI / 2);
const BETA1 = Math.asin(qAuth(LAT0) / QP);
const RQ = A * Math.sqrt(QP / 2);
const M0 = Math.cos(LAT0) / Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2);
const DD = (A * M0) / (RQ * Math.cos(BETA1));

/** Zemepisné súradnice -> projekčné metre LAEA (bez posunov x_0/y_0). */
function laeaForward(latDeg: number, lonDeg: number): [number, number] {
  const phi = (latDeg * Math.PI) / 180;
  const lam = (lonDeg * Math.PI) / 180;
  const beta = Math.asin(qAuth(phi) / QP);
  const denom =
    1 + Math.sin(BETA1) * Math.sin(beta) + Math.cos(BETA1) * Math.cos(beta) * Math.cos(lam - LON0);
  if (denom <= 0) return [Number.NaN, Number.NaN];
  const B = RQ * Math.sqrt(2 / denom);
  const x = B * DD * Math.cos(beta) * Math.sin(lam - LON0);
  const y =
    (B / DD) *
    (Math.cos(BETA1) * Math.sin(beta) - Math.sin(BETA1) * Math.cos(beta) * Math.cos(lam - LON0));
  return [x, y];
}

// ---------- zoznam snímkov ----------
function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function prefixFor(d: Date): string {
  return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/OPERA/COMP/`;
}

function fileToIso(key: string): string {
  const m = /OPERA@(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})@/.exec(key);
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z`;
}

async function listPrefix(bucket: string, prefix: string): Promise<string[]> {
  const url = `${bucket}?list-type=2&prefix=${encodeURIComponent(prefix)}&max-keys=1000`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`OPERA radar: HTTP ${res.status}`);
  const xml = await res.text();
  const keys: string[] = [];
  for (const m of xml.matchAll(/<Key>([^<]+DBZH\.tiff)<\/Key>/g)) keys.push(m[1]);
  return keys;
}

/** Zoznam posledných snímkov (najnovší je posledný v poli). */
export async function listOperaFrames(limit = 12): Promise<OperaFrame[]> {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  const found = new Set<string>();
  await Promise.all(
    BUCKETS.flatMap((bucket) =>
      [prefixFor(yesterday), prefixFor(now)].map(async (p) => {
        try {
          for (const k of await listPrefix(bucket, p)) found.add(k);
        } catch {
          /* ignoruj chýbajúci deň alebo nedostupné úložisko */
        }
      }),
    ),
  );
  const keys = [...found].sort();
  return keys.slice(-limit).map((k) => ({ file: k, time: fileToIso(k) }));
}

// ---------- dekódovanie COG ----------
type Ifd = Record<number, number[]>;

function readIfds(dv: DataView): Ifd[] {
  const out: Ifd[] = [];
  let off = dv.getUint32(4, true);
  const sizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8 };
  while (off) {
    const n = dv.getUint16(off, true);
    const tags: Ifd = {};
    for (let i = 0; i < n; i++) {
      const p = off + 2 + i * 12;
      const tag = dv.getUint16(p, true);
      const typ = dv.getUint16(p + 2, true);
      const cnt = dv.getUint32(p + 4, true);
      const size = (sizes[typ] ?? 1) * cnt;
      const vOff = size <= 4 ? p + 8 : dv.getUint32(p + 8, true);
      const vals: number[] = [];
      for (let k = 0; k < cnt; k++) {
        if (typ === 3) vals.push(dv.getUint16(vOff + k * 2, true));
        else if (typ === 4) vals.push(dv.getUint32(vOff + k * 4, true));
        else if (typ === 12) vals.push(dv.getFloat64(vOff + k * 8, true));
      }
      tags[tag] = vals;
    }
    out.push(tags);
    off = dv.getUint32(off + 2 + n * 12, true);
  }
  return out;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

export type OperaGrid = {
  cols: number;
  rows: number;
  dbz: Float32Array;
  /** projekčné metre LAEA ľavého horného rohu a veľkosť pixela */
  left: number;
  top: number;
  scale: number;
  time: string;
};

/** Stiahne snímok a dekóduje zvolenú úroveň prehľadu (0 = plné rozlíšenie 1 km). */
export async function fetchOperaGrid(file: string, level = 1): Promise<OperaGrid> {
  let res: Response | null = null;
  for (const bucket of BUCKETS) {
    const attempt = await fetch(`${bucket}/${file}`).catch(() => null);
    if (attempt?.ok) {
      res = attempt;
      break;
    }
  }
  if (!res) throw new Error("OPERA radar: snímka nie je dostupná");
  const buf = new Uint8Array(await res.arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const ifds = readIfds(dv);
  if (!ifds.length) throw new Error("OPERA radar: prázdny GeoTIFF");
  const base = ifds[0];
  const full = base[256][0];
  const idx = Math.min(level, ifds.length - 1);
  const t = ifds[idx];
  const cols = t[256][0];
  const rows = t[257][0];
  const tw = t[322][0];
  const th = t[323][0];
  const spp = t[277]?.[0] ?? 1;
  const offsets = t[324];
  const lengths = t[325];

  // geometria z plného rozlíšenia (tiepoint + pixel scale)
  const tie = base[33922] ?? [0, 0, 0, -500, 500, 0];
  const px = base[33550]?.[0] ?? 1000;
  const left = tie[3] - 1950000;
  const top = tie[4] + 2100000;
  const scale = (px * full) / cols;

  const dbz = new Float32Array(cols * rows).fill(Number.NaN);
  const tx = Math.ceil(cols / tw);
  const ty = Math.ceil(rows / th);
  for (let j = 0; j < ty; j++) {
    for (let i = 0; i < tx; i++) {
      const k = j * tx + i;
      const start = offsets[k];
      const len = lengths[k];
      if (!len) continue;
      const dec = await inflate(buf.subarray(start, start + len));
      const f32 = new Float32Array(dec.buffer, dec.byteOffset, Math.floor(dec.byteLength / 4));
      for (let y = 0; y < th; y++) {
        const gy = j * th + y;
        if (gy >= rows) break;
        for (let x = 0; x < tw; x++) {
          const gx = i * tw + x;
          if (gx >= cols) continue;
          const v = f32[(y * tw + x) * spp];
          if (!Number.isFinite(v) || v < -100 || v > 100) continue;
          dbz[gy * cols + gx] = v;
        }
      }
    }
  }

  return { cols, rows, dbz, left, top, scale, time: fileToIso(file) };
}

/** Odrazivosť (dBZ) v danom bode; NaN mimo mriežky. */
export function sampleOperaDbz(grid: OperaGrid, lat: number, lon: number): number {
  const [x, y] = laeaForward(lat, lon);
  if (!Number.isFinite(x)) return Number.NaN;
  const col = Math.floor((x - grid.left) / grid.scale);
  const row = Math.floor((grid.top - y) / grid.scale);
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return Number.NaN;
  return grid.dbz[row * grid.cols + col];
}

// ---------- prekreslenie do Web Mercator ----------
function latToMercY(lat: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + r / 2));
}

/**
 * Vykreslí mriežku do priehľadného PNG vo výreze `OPERA_VIEW_BOUNDS`.
 * `mode = "mercator"` pre Leaflet prekryv, `"equirect"` pre naše exportné grafiky.
 */
export function renderOperaPng(
  grid: OperaGrid,
  width = 1400,
  mode: "mercator" | "equirect" = "mercator",
  viewBounds: { south: number; west: number; north: number; east: number } = OPERA_VIEW_BOUNDS,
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
      const [x, y] = laeaForward(lat, lon);
      if (!Number.isFinite(x)) continue;
      const col = Math.floor((x - grid.left) / grid.scale);
      const row = Math.floor((grid.top - y) / grid.scale);
      if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) continue;
      const v = grid.dbz[row * grid.cols + col];
      if (!Number.isFinite(v) || v < DBZ_MIN_DRAW) continue;
      const [r, g, bl] = dbzColor(v);
      const o = (py * width + px) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = bl;
      out[o + 3] = 255;
    }
  }

  return encodePng({ width, height, data: out, channels: 4, depth: 8 });
}
