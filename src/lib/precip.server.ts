/**
 * Serverová detekcia zrážok: SHMÚ (SK), OPERA (AT), RainViewer ako záloha.
 * Dlaždice sa dekódujú bez canvasu (fast-png), pixely sa klasifikujú
 * rovnakou paletou ako na mape zrážok a agregujú podľa okresov.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { decode as decodePng } from "fast-png";
import type { Database } from "@/integrations/supabase/types";
import type { CountryCode } from "@/lib/countries";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { classifyPrecipPixel, cellSizeKm } from "./precip-field";
import {
  erodeLevels,
  forEachCluster,
  robustLevel,
  clusterPasses,
  applyPersistence,
} from "./precip-clusters";

type AdminClient = SupabaseClient<Database>;

const ZOOM = 7;
const TILE = 256;
/** krok vzorkovania dlaždice v pixeloch – rovnaký ako na mape zrážok */
const STEP = 3;
type Bbox = { minLat: number; maxLat: number; minLon: number; maxLon: number };
const BBOX: Bbox = { minLat: 47.5, maxLat: 49.8, minLon: 16.6, maxLon: 22.8 };

/** Výrez a mapové podklady pre jednotlivé krajiny. */
const COUNTRY_CONF: Record<
  CountryCode,
  {
    bbox: Bbox;
    districts: "sk-districts" | "cz-districts" | "at-districts" | "pl-districts" | "hu-districts";
  }
> = {
  SK: { bbox: BBOX, districts: "sk-districts" },
  CZ: {
    bbox: { minLat: 48.5, maxLat: 51.1, minLon: 12.0, maxLon: 18.9 },
    districts: "cz-districts",
  },
  AT: {
    bbox: { minLat: 46.3, maxLat: 49.1, minLon: 9.4, maxLon: 17.2 },
    districts: "at-districts",
  },
  PL: {
    bbox: { minLat: 48.9, maxLat: 55.0, minLon: 13.9, maxLon: 24.3 },
    districts: "pl-districts",
  },
  HU: {
    bbox: { minLat: 45.6, maxLat: 48.7, minLon: 16.0, maxLon: 22.95 },
    districts: "hu-districts",
  },
};
/** jedno automatické hlásenie o daždi na okres za 45 minút */
const RAIN_COOLDOWN_MS = 45 * 60 * 1000;
/** minimálny počet buniek súvislej oblasti nad okresom */
const MIN_OKRES_CELLS = 8;
/** koľko buniek silného dažďa musí okres mať, aby sme jav označili ako silný */
const HEAVY_MIN_CELLS = 12;

/** prahy odrazivosti radaru SHMÚ (dBZ) pre naše dve úrovne zrážok */
export const SHMU_DBZ_RAIN = 25;
export const SHMU_DBZ_HEAVY = 45;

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

function mercY(lat: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 * Math.log((1 + s) / (1 - s));
}

type ServerGrid = {
  levels: Uint8Array;
  cols: number;
  rows: number;
  latOf: (row: number) => number;
  lonOf: (col: number) => number;
};

/** Geometria mriežky (zhodná pre oba zdroje radaru), aby prahy zhlukov platili rovnako. */
function gridGeometry() {
  const x0 = Math.floor(lonToPx(BBOX.minLon) / TILE);
  const x1 = Math.floor(lonToPx(BBOX.maxLon) / TILE);
  const y0 = Math.floor(latToPx(BBOX.maxLat) / TILE);
  const y1 = Math.floor(latToPx(BBOX.minLat) / TILE);
  const cols = Math.floor(((x1 - x0 + 1) * TILE) / STEP);
  const rows = Math.floor(((y1 - y0 + 1) * TILE) / STEP);
  const originX = x0 * TILE;
  const originY = y0 * TILE;
  return {
    x0,
    x1,
    y0,
    y1,
    cols,
    rows,
    latOf: (row: number) => pxToLat(originY + (row + 0.5) * STEP),
    lonOf: (col: number) => pxToLon(originX + (col + 0.5) * STEP),
  };
}

/**
 * Prevzorkuje konkrétny radarový snímok SHMÚ (dBZ) na našu mriežku.
 * Automatické hlásenia počítajú od SHMU_DBZ_RAIN, mapa zrážok si pýta aj slabšie zrážky.
 * `typical`: `dbz` bunky je medián jej bodov namiesto maxima (maximum intenzitu nadhodnocuje).
 */
export async function buildShmuPrecipGrid(
  file: string,
  minDbz = SHMU_DBZ_RAIN,
  typical = false,
): Promise<(ServerGrid & { time: string; dbz: Uint8Array }) | null> {
  const { fetchShmuGrid } = await import("./shmu-radar.server");
  const src = await fetchShmuGrid(file);

  const geo = gridGeometry();
  const levels = new Uint8Array(geo.cols * geo.rows);
  // odrazivosť bunky (dBZ, zaokrúhlená) – mapa z nej ukazuje intenzitu podľa stupnice
  const dbz = new Uint8Array(geo.cols * geo.rows);
  const yTop = mercY(src.bounds.north);
  const yBottom = mercY(src.bounds.south);
  // koľko zdrojových pixelov pripadá na jednu našu bunku (berieme z nich maximum)
  const blockX = Math.max(1, Math.round(src.cols / geo.cols / 2));
  const blockY = Math.max(1, Math.round(src.rows / geo.rows / 2));

  for (let row = 0; row < geo.rows; row++) {
    const lat = geo.latOf(row);
    if (lat > src.bounds.north || lat < src.bounds.south) continue;
    const sy = Math.floor(((yTop - mercY(lat)) / (yTop - yBottom)) * src.rows);
    for (let col = 0; col < geo.cols; col++) {
      const lon = geo.lonOf(col);
      if (lon < src.bounds.west || lon > src.bounds.east) continue;
      const sx = Math.floor(
        ((lon - src.bounds.west) / (src.bounds.east - src.bounds.west)) * src.cols,
      );
      let best = Number.NaN;
      const block: number[] = [];
      for (let dy = -blockY; dy <= blockY; dy++) {
        const py = sy + dy;
        if (py < 0 || py >= src.rows) continue;
        for (let dx = -blockX; dx <= blockX; dx++) {
          const px = sx + dx;
          if (px < 0 || px >= src.cols) continue;
          const v = src.dbz[py * src.cols + px];
          if (Number.isFinite(v) && (!Number.isFinite(best) || v > best)) best = v;
          if (typical) block.push(Number.isFinite(v) ? v : 0);
        }
      }
      if (!Number.isFinite(best) || best < minDbz) continue;
      levels[row * geo.cols + col] = best >= SHMU_DBZ_HEAVY ? 2 : 1;
      const value = typical ? block.sort((a, b) => a - b)[block.length >> 1]! : best;
      dbz[row * geo.cols + col] = Math.max(1, Math.min(90, Math.round(value)));
    }
  }

  return {
    levels,
    dbz,
    cols: geo.cols,
    rows: geo.rows,
    latOf: geo.latOf,
    lonOf: geo.lonOf,
    time: src.time,
  };
}

/**
 * Prevzorkuje radarovú mozaiku SHMÚ (dBZ) na našu mriežku.
 * `back` = 0 najnovší snímok, 1 predchádzajúci.
 */
export async function fetchShmuPrecipGrid(back = 0): Promise<ServerGrid | null> {
  const { listShmuFrames } = await import("./shmu-radar.server");
  const frames = await listShmuFrames(4);
  if (frames.length <= back) return null;
  const frame = frames[frames.length - 1 - back];
  return await buildShmuPrecipGrid(frame.file);
}

/**
 * Prevzorkuje celoeurópsky kompozit OPERA (dBZ) na našu mriežku nad daným výrezom.
 * Používa sa pre Rakúsko, kde je OPERA hlavným radarovým zdrojom.
 */
export async function fetchOperaPrecipGrid(
  back = 0,
  bbox: Bbox = BBOX,
): Promise<ServerGrid | null> {
  const { listOperaFrames, fetchOperaGrid, sampleOperaDbz } = await import("./opera-radar.server");
  const frames = await listOperaFrames(4);
  if (frames.length <= back) return null;
  const frame = frames[frames.length - 1 - back];
  const src = await fetchOperaGrid(frame.file, 1);

  const x0 = Math.floor(lonToPx(bbox.minLon) / TILE);
  const x1 = Math.floor(lonToPx(bbox.maxLon) / TILE);
  const y0 = Math.floor(latToPx(bbox.maxLat) / TILE);
  const y1 = Math.floor(latToPx(bbox.minLat) / TILE);
  const cols = Math.floor(((x1 - x0 + 1) * TILE) / STEP);
  const rows = Math.floor(((y1 - y0 + 1) * TILE) / STEP);
  const originX = x0 * TILE;
  const originY = y0 * TILE;
  const latOf = (row: number) => pxToLat(originY + (row + 0.5) * STEP);
  const lonOf = (col: number) => pxToLon(originX + (col + 0.5) * STEP);

  const levels = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    const lat = latOf(row);
    for (let col = 0; col < cols; col++) {
      const v = sampleOperaDbz(src, lat, lonOf(col));
      if (!Number.isFinite(v) || v < SHMU_DBZ_RAIN) continue;
      levels[row * cols + col] = v >= SHMU_DBZ_HEAVY ? 2 : 1;
    }
  }
  return { levels, cols, rows, latOf, lonOf };
}

/**
 * Stiahne radarový snímok (0 = najnovší, 1 = predchádzajúci)
 * a prevedie ho na mriežku intenzity nad výrezom SR.
 */
async function fetchPrecipGridServer(back = 0, bbox: Bbox = BBOX): Promise<ServerGrid | null> {
  const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
  if (!res.ok) return null;
  const maps = (await res.json()) as {
    host: string;
    radar?: { past?: { time: number; path: string }[] };
  };
  const past = maps.radar?.past ?? [];
  if (past.length <= back) return null;
  const frame = past[past.length - 1 - back];

  const x0 = Math.floor(lonToPx(bbox.minLon) / TILE);
  const x1 = Math.floor(lonToPx(bbox.maxLon) / TILE);
  const y0 = Math.floor(latToPx(bbox.maxLat) / TILE);
  const y1 = Math.floor(latToPx(bbox.minLat) / TILE);

  const width = (x1 - x0 + 1) * TILE;
  const height = (y1 - y0 + 1) * TILE;
  const cols = Math.floor(width / STEP);
  const rows = Math.floor(height / STEP);
  const levels = new Uint8Array(cols * rows);

  const jobs: Promise<void>[] = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const url = `${maps.host}${frame.path}/${TILE}/${ZOOM}/${tx}/${ty}/2/0_0.png`;
      jobs.push(
        (async () => {
          try {
            const r = await fetch(url);
            if (!r.ok) return;
            const img = decodePng(new Uint8Array(await r.arrayBuffer()));
            const ch = img.channels;
            const data = img.data as Uint8Array | Uint16Array;
            const offX = (tx - x0) * TILE;
            const offY = (ty - y0) * TILE;
            for (let py = 0; py < img.height; py++) {
              for (let px = 0; px < img.width; px++) {
                const i = (py * img.width + px) * ch;
                const rr = Number(data[i]);
                const gg = ch >= 3 ? Number(data[i + 1]) : rr;
                const bb = ch >= 3 ? Number(data[i + 2]) : rr;
                const aa = ch === 4 ? Number(data[i + 3]) : ch === 2 ? Number(data[i + 1]) : 255;
                const level = classifyPrecipPixel(rr, gg, bb, aa);
                if (!level) continue;
                // maximum z bloku STEP×STEP, aby sa nestratili jadrá zrážok
                const rx = Math.floor((offX + px) / STEP);
                const ry = Math.floor((offY + py) / STEP);
                if (rx >= cols || ry >= rows) continue;
                const gi = ry * cols + rx;
                if (level > levels[gi]) levels[gi] = level;
              }
            }
          } catch {
            /* preskoč chybnú dlaždicu */
          }
        })(),
      );
    }
  }
  await Promise.all(jobs);

  const originX = x0 * TILE;
  const originY = y0 * TILE;
  return {
    levels,
    cols,
    rows,
    latOf: (row: number) => pxToLat(originY + (row + 0.5) * STEP),
    lonOf: (col: number) => pxToLon(originX + (col + 0.5) * STEP),
  };
}

/**
 * Vytvorí automatické hlásenie „Dážď“ (resp. „Silný dážď“) pre okresy,
 * nad ktorými radar zaznamenal súvislé zrážky.
 */
export async function detectPrecip(
  supabaseAdmin: AdminClient,
  origin: string,
  country: CountryCode = "SK",
): Promise<{
  samples: number;
  okresy: number;
  alerts: number;
  cleared: number;
  radarOutage?: boolean;
}> {
  const conf = COUNTRY_CONF[country];
  // primárny zdroj: radarová mozaika SHMÚ (dBZ, len SK), záloha: RainViewer
  let grid: ServerGrid | null = null;
  let prevGrid: ServerGrid | null = null;
  if (country === "SK") {
    [grid, prevGrid] = await Promise.all([
      fetchShmuPrecipGrid(0).catch(() => null),
      fetchShmuPrecipGrid(1).catch(() => null),
    ]);
  }
  if (country === "AT" || country === "PL" || country === "HU") {
    // Rakúsko, Poľsko a Maďarsko používajú celoeurópsky kompozit OPERA
    [grid, prevGrid] = await Promise.all([
      fetchOperaPrecipGrid(0, conf.bbox).catch(() => null),
      fetchOperaPrecipGrid(1, conf.bbox).catch(() => null),
    ]);
  }
  if (!grid) {
    [grid, prevGrid] = await Promise.all([
      fetchPrecipGridServer(0, conf.bbox),
      fetchPrecipGridServer(1, conf.bbox).catch(() => null),
    ]);
  }
  if (!grid) {
    // výpadok radaru – existujúce hlásenia nemažeme, nech vypršia štandardne
    return { samples: 0, okresy: 0, alerts: 0, cleared: 0, radarOutage: true };
  }

  const districts = await loadDistricts(origin, conf.districts);
  const { cols, rows } = grid;
  // dvoj-snímkový filter ako na mape: echo musí byť aj v predchádzajúcom snímku
  let persisted = new Uint8Array(grid.levels);
  if (prevGrid && prevGrid.cols === cols && prevGrid.rows === rows) {
    let prevWet = 0;
    for (let i = 0; i < prevGrid.levels.length; i++) if (prevGrid.levels[i]) prevWet++;
    // tolerantne – bunka sa medzi snímkami posunie
    if (prevWet > 0)
      persisted = new Uint8Array(applyPersistence(persisted, prevGrid.levels, cols, rows));
  }
  // rovnaká erózia šumu ako na mape zrážok
  const levels = erodeLevels(persisted, cols, rows);
  let wetCells = 0;
  const tally = new Map<
    string,
    { count: number; heavy: number; maxLevel: number; lat: number; lon: number }
  >();
  // len súvislé oblasti, ktoré prejdú rovnakými prahmi ako mapa
  forEachCluster(levels, cols, rows, (members) => {
    const inside: { lat: number; lon: number; level: number; okres: string }[] = [];
    let clusterLatSum = 0;
    for (const idx of members) {
      const cx = idx % cols;
      const cy = (idx - cx) / cols;
      const lat = grid.latOf(cy);
      const lon = grid.lonOf(cx);
      clusterLatSum += lat;
      const okres = resolveOkres(districts, lat, lon);
      if (!okres) continue;
      inside.push({ lat, lon, level: levels[idx], okres });
    }
    if (!inside.length) return;
    const cLat = clusterLatSum / members.length;
    const size = cellSizeKm(cLat);
    const area = members.length * size.w * size.h;
    const clusterLevel = robustLevel(inside.map((p) => p.level));
    const strongCells = inside.reduce((s, p) => s + (p.level >= 2 ? 1 : 0), 0);
    if (!clusterPasses({ cells: members.length, areaKm2: area, strongCells, level: clusterLevel }))
      return;

    wetCells += inside.length;
    for (const p of inside) {
      const lvl = Math.min(p.level, clusterLevel);
      const prev = tally.get(p.okres) ?? { count: 0, heavy: 0, maxLevel: 0, lat: 0, lon: 0 };
      prev.count += 1;
      if (lvl >= 2) prev.heavy += 1;
      prev.maxLevel = Math.max(prev.maxLevel, lvl);
      prev.lat += p.lat;
      prev.lon += p.lon;
      tally.set(p.okres, prev);
    }
  });

  const hits = [...tally.entries()].filter(([, v]) => v.count >= MIN_OKRES_CELLS);
  const raining = new Set(hits.map(([okres]) => okres));
  // prázdna mriežka po nedávnom nenulovom behu = pravdepodobný výpadok dlaždíc,
  // vtedy hlásenia nemažeme
  const outage =
    grid.levels.every((v) => v === 0) && (await hadRecentRadarData(supabaseAdmin, country));
  const cleared = outage ? 0 : await clearStaleRain(supabaseAdmin, raining, country);
  if (!hits.length)
    return { samples: wetCells, okresy: 0, alerts: 0, cleared, radarOutage: outage };

  const cooldownSince = new Date(Date.now() - RAIN_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .in("typ_javu", ["Dážď", "Silný dážď"])
    .eq("country", country)
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  const bucket = Math.floor(Date.now() / RAIN_COOLDOWN_MS);
  const batch: Database["public"]["Tables"]["reports"]["Insert"][] = [];
  for (const [okres, v] of hits) {
    if (blocked.has(okres)) continue;
    const heavy = v.heavy >= HEAVY_MIN_CELLS;
    const typ = heavy ? "Silný dážď" : "Dážď";
    const cLat = v.lat / v.count;
    const cLon = v.lon / v.count;
    let place = `okres ${okres}`;
    if (country === "SK") {
      const { describePlace } = await import("@/lib/obce.server");
      place = await describePlace(origin, cLat, cLon, okres);
    }
    const placeLabel = place.replace(/\s*\(okres .*\)$/, "");
    const text = heavy
      ? `Radar zaznamenal intenzívne zrážky — ${place}.`
      : `Radar zaznamenal zrážky — ${place}.`;
    batch.push({
      typ_javu: typ,
      lokalita: placeLabel || okres,
      okres,
      text_hlasenia: text,
      author_id: null,
      author_name: "SWS",
      lat: cLat,
      lon: cLon,
      is_auto: true,
      country,
      auto_key: `dazd:${country}:${okres}:${bucket}`,
    });
  }
  let alerts = 0;
  // jeden hromadný zápis — po jednom to pri veľa okresoch (Česko) nestíhalo časový limit
  if (batch.length) {
    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .upsert(batch, { onConflict: "auto_key", ignoreDuplicates: true })
      .select("id");
    if (error) throw new Error(`Precip report insert failed: ${error.message}`);
    alerts = inserted?.length ?? 0;
  }

  return { samples: wetCells, okresy: hits.length, alerts, cleared };
}

/** minimálny vek automatického hlásenia, kým ho smieme zmazať (aby nebliklo) */
const CLEAR_GRACE_MS = 5 * 60 * 1000;

/** Mal predchádzajúci beh radarové dáta? (rozlíši výpadok od naozaj suchého počasia) */
async function hadRecentRadarData(
  supabaseAdmin: AdminClient,
  country: CountryCode,
): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("job_runs")
    .select("detail")
    .eq("job", country === "SK" ? "precip-poll" : `precip-poll-${country.toLowerCase()}`)
    .order("created_at", { ascending: false })
    .limit(1);
  const detail = (data?.[0]?.detail ?? null) as { samples?: number } | null;
  return (detail?.samples ?? 0) > 0;
}

/**
 * Zmaže automatické hlásenia o daždi v okresoch, kde radar už zrážky nevidí,
 * takže hlásenie zmizne z mapy skôr než po štandardných 45 minútach.
 */
async function clearStaleRain(
  supabaseAdmin: AdminClient,
  raining: Set<string>,
  country: CountryCode,
): Promise<number> {
  const { data } = await supabaseAdmin
    .from("reports")
    .select("id, okres")
    .eq("is_auto", true)
    .in("typ_javu", ["Dážď", "Silný dážď"])
    .eq("country", country)
    .lt("created_at", new Date(Date.now() - CLEAR_GRACE_MS).toISOString());
  const stale = (data ?? []).filter((r) => !r.okres || !raining.has(r.okres)).map((r) => r.id);
  if (!stale.length) return 0;
  await supabaseAdmin.from("reports").delete().in("id", stale);
  return stale.length;
}
