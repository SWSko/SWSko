/**
 * Mozaika radaru strednej Európy poskladaná z otvorených dát národných
 * meteorologických služieb:
 *   - SHMÚ (SK)              – ODIM_H5 kompozit odrazivosti
 *   - ČHMÚ (CZ)              – ODIM_H5 kompozit odrazivosti
 *   - GeoSphere Austria (AT) – INCA zrážkové pole (prepočet mm/15 min → dBZ)
 *   - DWD (DE)               – radarový kompozit WN cez verejný WMS
 *
 * Všetky zdroje sa prevzorkujú na jednu spoločnú mriežku v Web Mercatore
 * a vykreslia sa našou jednotnou dBZ stupnicou.
 */
import { decode as decodePng, encode as encodePng } from "fast-png";
import { EURO_BOUNDS, EURO_PNG_WIDTH, euroPngHeight, mercY } from "@/lib/euro-radar-bounds";
import {
  dbzColor,
  DBZ_MIN_DRAW,
  fetchShmuGrid,
  listShmuFrames,
  type ShmuGrid,
} from "@/lib/shmu-radar.server";
import { fetchChmiGrid, listChmiFrames } from "@/lib/chmi-radar.server";
import { fetchIncaGrid, listIncaFrames } from "@/lib/inca-radar.server";

export type EuroFrame = { time: string };

export type EuroSource = "SHMÚ" | "ČHMÚ" | "GeoSphere Austria" | "DWD";

const STEP_MS = 5 * 60 * 1000;
const MATCH_MS = 7 * 60 * 1000;

function alignToStep(ms: number): number {
  return Math.floor(ms / STEP_MS) * STEP_MS;
}

/**
 * Spoločná časová os mozaiky. Základom je ČHMÚ (spoľahlivý 5-minútový krok),
 * pri jeho výpadku sa použije SHMÚ a nakoniec dopočítané časy.
 */
export async function listEuroFrames(limit = 6): Promise<EuroFrame[]> {
  const bases: (() => Promise<string[]>)[] = [
    async () => (await listChmiFrames(limit)).map((f) => f.time),
    async () => (await listShmuFrames(limit)).map((f) => f.time),
  ];
  for (const base of bases) {
    try {
      const times = await base();
      if (times.length) {
        return times
          .slice(-limit)
          .map((t) => ({ time: new Date(alignToStep(new Date(t).getTime())).toISOString() }));
      }
    } catch {
      /* skúsime ďalší zdroj */
    }
  }
  const last = alignToStep(Date.now() - 10 * 60 * 1000);
  return Array.from({ length: limit }, (_, i) => ({
    time: new Date(last - (limit - 1 - i) * STEP_MS).toISOString(),
  }));
}

/* ---------------------------------------------------------------- plátno */

const W = EURO_PNG_WIDTH;
const H = euroPngHeight();

const MY_NORTH = mercY(EURO_BOUNDS.north);
const MY_SOUTH = mercY(EURO_BOUNDS.south);

function lonAt(x: number): number {
  return EURO_BOUNDS.west + ((x + 0.5) / W) * (EURO_BOUNDS.east - EURO_BOUNDS.west);
}

function mercAt(y: number): number {
  return MY_NORTH - ((y + 0.5) / H) * (MY_NORTH - MY_SOUTH);
}

function put(best: Float32Array, x: number, y: number, dbz: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = y * W + x;
  if (!(best[o] >= dbz)) best[o] = dbz;
}

/** Prevzorkovanie mriežky v sférickom Mercatore (SHMÚ, ČHMÚ) na naše plátno. */
function drawMercatorGrid(best: Float32Array, grid: ShmuGrid) {
  const gN = mercY(grid.bounds.north);
  const gS = mercY(grid.bounds.south);
  const { west, east } = grid.bounds;
  for (let y = 0; y < H; y++) {
    const my = mercAt(y);
    if (my > gN || my < gS) continue;
    const row = Math.floor(((gN - my) / (gN - gS)) * grid.rows);
    if (row < 0 || row >= grid.rows) continue;
    for (let x = 0; x < W; x++) {
      const lon = lonAt(x);
      if (lon < west || lon > east) continue;
      const col = Math.floor(((lon - west) / (east - west)) * grid.cols);
      if (col < 0 || col >= grid.cols) continue;
      const v = grid.dbz[row * grid.cols + col];
      if (Number.isFinite(v) && v >= DBZ_MIN_DRAW) put(best, x, y, v);
    }
  }
}

/** Intenzita zrážok (mm za 15 min) → približná odrazivosť podľa Marshall-Palmera. */
function rainToDbz(mm15: number): number {
  const rate = mm15 * 4; // mm/h
  if (rate <= 0) return Number.NaN;
  return 10 * Math.log10(200 * Math.pow(rate, 1.6));
}

/* ------------------------------------------------------------------- DWD */

const DWD_WMS = "https://maps.dwd.de/geoserver/dwd/wms";
const DWD_LAYER = "dwd:Radar_wn-analysis_1x1km_ger";

/** Triedy nemeckej stupnice odrazivosti (od najslabšej po najsilnejšiu). */
const DWD_PALETTE: { rgb: [number, number, number]; dbz: number }[] = [
  { rgb: [153, 255, 255], dbz: 7 },
  { rgb: [51, 255, 255], dbz: 12 },
  { rgb: [0, 202, 202], dbz: 17 },
  { rgb: [0, 153, 52], dbz: 22 },
  { rgb: [77, 191, 26], dbz: 27 },
  { rgb: [153, 204, 0], dbz: 32 },
  { rgb: [204, 230, 0], dbz: 37 },
  { rgb: [255, 255, 0], dbz: 42 },
  { rgb: [255, 196, 0], dbz: 46 },
  { rgb: [255, 137, 0], dbz: 50 },
  { rgb: [255, 0, 0], dbz: 54 },
  { rgb: [180, 0, 0], dbz: 58 },
  { rgb: [72, 72, 255], dbz: 62 },
  { rgb: [0, 0, 202], dbz: 66 },
  { rgb: [153, 0, 153], dbz: 70 },
  { rgb: [255, 51, 255], dbz: Number.NaN }, // hranica pokrytia / bez dát
  { rgb: [0, 0, 0], dbz: 78 },
];

function dwdDbz(r: number, g: number, b: number): number {
  let bestD = Infinity;
  let bestV = Number.NaN;
  for (const c of DWD_PALETTE) {
    const d = (c.rgb[0] - r) ** 2 + (c.rgb[1] - g) ** 2 + (c.rgb[2] - b) ** 2;
    if (d < bestD) {
      bestD = d;
      bestV = c.dbz;
    }
  }
  return bestD <= 90 * 90 ? bestV : Number.NaN;
}

function mercMeters(lat: number): number {
  return mercY(lat) * 6378137;
}

/** Nemecký kompozit načítame priamo v našom výreze a rozlíšení (EPSG:3857). */
async function drawDwd(best: Float32Array, timeIso: string): Promise<void> {
  const minx = (EURO_BOUNDS.west * Math.PI * 6378137) / 180;
  const maxx = (EURO_BOUNDS.east * Math.PI * 6378137) / 180;
  const miny = mercMeters(EURO_BOUNDS.south);
  const maxy = mercMeters(EURO_BOUNDS.north);

  const base = new URL(DWD_WMS);
  base.searchParams.set("service", "WMS");
  base.searchParams.set("version", "1.3.0");
  base.searchParams.set("request", "GetMap");
  base.searchParams.set("layers", DWD_LAYER);
  base.searchParams.set("styles", "");
  base.searchParams.set("format", "image/png");
  base.searchParams.set("transparent", "true");
  base.searchParams.set("crs", "EPSG:3857");
  base.searchParams.set("bbox", `${minx},${miny},${maxx},${maxy}`);
  base.searchParams.set("width", String(W));
  base.searchParams.set("height", String(H));

  // Skúsime presný čas; DWD zverejňuje snímky s oneskorením, preto pri
  // nenájdenom termíne krokujeme dozadu a nakoniec vezmeme poslednú dostupnú.
  const wanted = new Date(timeIso).getTime();
  const attempts: (string | null)[] = [
    new Date(wanted).toISOString().replace(/\.\d{3}Z$/, "Z"),
    new Date(wanted - STEP_MS).toISOString().replace(/\.\d{3}Z$/, "Z"),
    new Date(wanted - 2 * STEP_MS).toISOString().replace(/\.\d{3}Z$/, "Z"),
    Date.now() - wanted < 30 * 60 * 1000 ? null : undefined,
  ].filter((v) => v !== undefined) as (string | null)[];

  let buf: ArrayBuffer | null = null;
  let lastErr: unknown = new Error("DWD WMS: bez snímky");
  for (const t of attempts) {
    const url = new URL(base);
    if (t) url.searchParams.set("time", t);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`DWD WMS: HTTP ${res.status}`);
      if (!(res.headers.get("content-type") ?? "").includes("image/png")) {
        throw new Error("DWD WMS: termín nie je dostupný");
      }
      buf = await res.arrayBuffer();
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!buf) throw lastErr;

  const img = decodePng(new Uint8Array(buf));

  const { width, height, channels, data } = img as unknown as {
    width: number;
    height: number;
    channels: number;
    data: Uint8Array | Uint16Array;
  };
  if (channels < 3) return;
  const scale = img.depth === 16 ? 1 / 257 : 1;

  for (let y = 0; y < Math.min(height, H); y++) {
    for (let x = 0; x < Math.min(width, W); x++) {
      const o = (y * width + x) * channels;
      const a = channels === 4 ? Number(data[o + 3]) * scale : 255;
      if (a < 40) continue;
      const dbz = dwdDbz(
        Number(data[o]) * scale,
        Number(data[o + 1]) * scale,
        Number(data[o + 2]) * scale,
      );
      if (Number.isFinite(dbz) && dbz >= DBZ_MIN_DRAW) put(best, x, y, dbz);
    }
  }
}

/* -------------------------------------------------------------- mozaika */

async function nearest<T extends { time: string }>(
  list: () => Promise<T[]>,
  target: number,
): Promise<T | null> {
  const items = await list();
  let best: T | null = null;
  let bestD = Infinity;
  for (const it of items) {
    const d = Math.abs(new Date(it.time).getTime() - target);
    if (d < bestD) {
      bestD = d;
      best = it;
    }
  }
  return best && bestD <= MATCH_MS ? best : null;
}

export type EuroComposite = {
  png: Uint8Array;
  time: string;
  sources: EuroSource[];
  missing: EuroSource[];
};

/** Poskladá jednu snímku mozaiky. Výpadok zdroja mozaiku nezhodí. */
export async function renderEuroComposite(timeIso?: string): Promise<EuroComposite> {
  const target = timeIso
    ? new Date(timeIso).getTime()
    : new Date((await listEuroFrames(1))[0]!.time).getTime();
  const best = new Float32Array(W * H);
  const sources: EuroSource[] = [];
  const missing: EuroSource[] = [];

  const tasks: { name: EuroSource; run: () => Promise<void> }[] = [
    {
      name: "DWD",
      run: () => drawDwd(best, new Date(target).toISOString()),
    },
    {
      name: "ČHMÚ",
      run: async () => {
        const f = await nearest(() => listChmiFrames(8), target);
        if (!f) throw new Error("bez snímky");
        drawMercatorGrid(best, (await fetchChmiGrid(f.file)) as unknown as ShmuGrid);
      },
    },
    {
      name: "SHMÚ",
      run: async () => {
        const f = await nearest(() => listShmuFrames(8), target);
        if (!f) throw new Error("bez snímky");
        drawMercatorGrid(best, await fetchShmuGrid(f.file));
      },
    },
    {
      name: "GeoSphere Austria",
      run: async () => {
        let file: string | undefined;
        try {
          file = (await nearest(() => listIncaFrames(6), target))?.file;
        } catch {
          /* metadáta GeoSphere občas neodpovedia – vezmeme poslednú analýzu */
        }
        const grid = await fetchIncaGrid(file);
        const cells = grid.rows * grid.cols;
        for (let i = 0; i < cells; i++) {
          const mm = grid.values[i]!;
          if (mm < 0.05) continue;
          const dbz = rainToDbz(mm);
          if (!Number.isFinite(dbz) || dbz < DBZ_MIN_DRAW) continue;
          const lon = grid.lon[i]!;
          const lat = grid.lat[i]!;
          const x = Math.round(
            ((lon - EURO_BOUNDS.west) / (EURO_BOUNDS.east - EURO_BOUNDS.west)) * (W - 1),
          );
          const y = Math.round(((MY_NORTH - mercY(lat)) / (MY_NORTH - MY_SOUTH)) * (H - 1));
          for (let dy = 0; dy <= 1; dy++) {
            for (let dx = 0; dx <= 1; dx++) put(best, x + dx, y + dy, dbz);
          }
        }
      },
    },
  ];

  const results = await Promise.allSettled(tasks.map((t) => t.run()));
  results.forEach((r, i) => {
    const name = tasks[i]!.name;
    if (r.status === "fulfilled") sources.push(name);
    else {
      missing.push(name);
      console.warn(`[euro-radar] zdroj ${name} zlyhal:`, r.reason);
    }
  });

  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < best.length; i++) {
    const v = best[i]!;
    if (v < DBZ_MIN_DRAW) continue;
    const [r, g, b] = dbzColor(v);
    const o = i * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = Math.round(Math.min(1, 0.6 + (v - DBZ_MIN_DRAW) / 32) * 255);
  }

  return {
    png: encodePng({ width: W, height: H, data, channels: 4, depth: 8 }),
    time: new Date(target).toISOString(),
    sources,
    missing,
  };
}
