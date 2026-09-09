/**
 * Približný vertikálny rez odrazivosťou.
 *
 * Národné meteoslužby nezverejňujú kompletné objemové merania (ČHMÚ dáva len
 * jednu eleváciu 1,5°), preto profil skladáme z troch verejných kompozitov:
 *  - `zmax`  – maximálna odrazivosť v stĺpci,
 *  - `cappi` – odrazivosť v hladine 2 km,
 *  - `etop`  – výška vrcholu ozveny.
 * Výsledok je odborný odhad tvaru oblaku, nie priamy rez z objemových dát.
 */
import {
  fetchLevelGrid,
  listLevelFrames,
  sampleLevel,
  type LevelCountry,
  type LevelGrid,
  type LevelProduct,
} from "@/lib/radar-levels.server";

export const XS_COLUMNS = 200;
export const XS_ROWS = 64;
export const XS_TOP_KM = 16;

type CacheEntry = { grid: LevelGrid; expiresAt: number };
const gridCache = new Map<string, CacheEntry>();

async function latestGrid(
  country: LevelCountry,
  product: LevelProduct,
  frame?: string,
): Promise<LevelGrid | null> {
  const key = `${country}:${product}:${frame ?? "latest"}`;
  const hit = gridCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.grid;
  try {
    let file = frame;
    if (!file) {
      const frames = await listLevelFrames(country, product, 1);
      if (!frames.length) return null;
      file = frames[frames.length - 1].file;
    }
    const grid = await fetchLevelGrid(country, product, file);
    gridCache.set(key, { grid, expiresAt: Date.now() + 4 * 60 * 1000 });
    while (gridCache.size > 8) {
      const oldest = gridCache.keys().next();
      if (oldest.done) break;
      gridCache.delete(oldest.value);
    }
    return grid;
  } catch {
    return null;
  }
}

function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Modelový zvislý profil odrazivosti v jednom stĺpci. */
function columnProfile(zmax: number, cappi: number, top: number): (h: number) => number {
  const zTop = 5;
  const zGround = Number.isFinite(zmax) ? zmax : Number.NaN;
  const z2 = Number.isFinite(cappi) ? cappi : Number.isFinite(zmax) ? zmax - 3 : Number.NaN;
  return (h: number) => {
    if (!Number.isFinite(zGround) || !Number.isFinite(top) || h > top) return Number.NaN;
    if (top <= 2.2) {
      const t = top <= 0 ? 0 : h / top;
      return zGround + (zTop - zGround) * t;
    }
    if (h <= 2) {
      const t = h / 2;
      return zGround + (z2 - zGround) * t;
    }
    const t = (h - 2) / (top - 2);
    return z2 + (zTop - z2) * t;
  };
}

export type CrossSectionColumn = {
  lat: number;
  lon: number;
  distKm: number;
  zmax: number | null;
  cappi: number | null;
  etop: number | null;
};

export type CrossSectionResult = {
  available: boolean;
  country: LevelCountry;
  time: string | null;
  /** dĺžka rezu v km */
  lengthKm: number;
  columns: CrossSectionColumn[];
  /** XS_ROWS × XS_COLUMNS hodnôt dBZ (zdola nahor), null = bez echa */
  grid: (number | null)[];
  rows: number;
  cols: number;
  topKm: number;
  stats: {
    maxDbz: number | null;
    maxEtopKm: number | null;
    coreHeightKm: number | null;
  };
  missing: string[];
};

export async function buildCrossSection(
  country: LevelCountry,
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
  frame?: string,
): Promise<CrossSectionResult> {
  const [zmaxGrid, cappiGrid, etopGrid] = await Promise.all([
    latestGrid(country, "zmax", frame),
    latestGrid(country, "cappi", frame),
    latestGrid(country, "etop", frame),
  ]);

  const missing: string[] = [];
  if (!zmaxGrid) missing.push("maximálna odrazivosť");
  if (!cappiGrid) missing.push("CAPPI 2 km");
  if (!etopGrid) missing.push("výška ozveny");

  const lengthKm = haversineKm(from.lat, from.lon, to.lat, to.lon);
  const columns: CrossSectionColumn[] = [];
  const grid: (number | null)[] = new Array(XS_ROWS * XS_COLUMNS).fill(null);

  let maxDbz = Number.NaN;
  let maxEtop = Number.NaN;
  let coreHeight = Number.NaN;

  if (zmaxGrid && etopGrid) {
    for (let i = 0; i < XS_COLUMNS; i++) {
      const t = i / (XS_COLUMNS - 1);
      const lat = from.lat + (to.lat - from.lat) * t;
      const lon = from.lon + (to.lon - from.lon) * t;
      const zmax = sampleLevel(zmaxGrid, lat, lon);
      const cappi = cappiGrid ? sampleLevel(cappiGrid, lat, lon) : Number.NaN;
      const etop = sampleLevel(etopGrid, lat, lon);

      columns.push({
        lat,
        lon,
        distKm: lengthKm * t,
        zmax: Number.isFinite(zmax) ? Math.round(zmax * 10) / 10 : null,
        cappi: Number.isFinite(cappi) ? Math.round(cappi * 10) / 10 : null,
        etop: Number.isFinite(etop) ? Math.round(etop * 100) / 100 : null,
      });

      if (!Number.isFinite(zmax) || !Number.isFinite(etop)) continue;
      if (!Number.isFinite(maxDbz) || zmax > maxDbz) {
        maxDbz = zmax;
        coreHeight = Math.min(2.5, etop * 0.4);
      }
      if (!Number.isFinite(maxEtop) || etop > maxEtop) maxEtop = etop;

      const profile = columnProfile(zmax, cappi, etop);
      for (let r = 0; r < XS_ROWS; r++) {
        const h = ((r + 0.5) / XS_ROWS) * XS_TOP_KM;
        const v = profile(h);
        if (!Number.isFinite(v) || v < 5) continue;
        grid[r * XS_COLUMNS + i] = Math.round(v * 10) / 10;
      }
    }
  }

  const time = zmaxGrid?.time ?? etopGrid?.time ?? null;

  return {
    available: !!(zmaxGrid && etopGrid),
    country,
    time,
    lengthKm: Math.round(lengthKm * 10) / 10,
    columns,
    grid,
    rows: XS_ROWS,
    cols: XS_COLUMNS,
    topKm: XS_TOP_KM,
    stats: {
      maxDbz: Number.isFinite(maxDbz) ? Math.round(maxDbz * 10) / 10 : null,
      maxEtopKm: Number.isFinite(maxEtop) ? Math.round(maxEtop * 100) / 100 : null,
      coreHeightKm: Number.isFinite(coreHeight) ? Math.round(coreHeight * 100) / 100 : null,
    },
    missing,
  };
}
