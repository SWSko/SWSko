/**
 * Upozornenia na zrážky na Slovensku z údajov SHMÚ:
 *  1. radar – posun zrážkového poľa medzi dvoma snímkami a jeho predĺženie
 *     dopredu („o ~20 min začne pršať v okrese X“),
 *  2. zrážkomerné stanice – v okrese práve začalo pršať.
 * Jeden push na okres za 3 hodiny (spoločný slot pre oba zdroje).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { findDistrict } from "./district-lookup";
import { SHMU_STATION_MAP } from "./shmu-stations";
import { canonicalOkres } from "./place-okres";
import { RAIN_ALERTS_AVAILABLE } from "./rain-alerts-config";
import {
  freshTempPoints,
  kindsByDistrict,
  radarAlertText,
  stationAlertText,
  type DistrictKind,
} from "./precip-type";

type AdminClient = SupabaseClient<Database>;

/* ───────────────────────── mriežka radaru ───────────────────────── */

const DOM = { minLat: 47.2, maxLat: 50.3, minLon: 15.8, maxLon: 23.4 };
/** veľkosť bunky ~4,5 km */
const D_LAT = 0.04;
const D_LON = 0.06;
const ROWS = Math.round((DOM.maxLat - DOM.minLat) / D_LAT);
const COLS = Math.round((DOM.maxLon - DOM.minLon) / D_LON);

/** od tejto odrazivosti považujeme bunku za zrážkovú (~0,6 mm/h) */
const RAIN_DBZ = 20;
/** polomer okolia stredu okresu v bunkách (~9 km) */
const RADIUS = 2;
/** najväčší hľadaný posun medzi snímkami v bunkách */
const MAX_SHIFT = 7;
/** okno lokálneho odhadu pohybu okolo okresu v bunkách (~80 km) */
const WINDOW = 18;
/** upozorňujeme na zrážky, ktoré prídu najneskôr o 45 minút */
const LEAD_MAX = 45;
/** zrážky, ktoré podľa staršieho snímku dorazili najviac pred toľko minútami, hlásime ako začínajúce */
const LATE_MAX = 10;
/** najmenší počet zrážkových buniek, ktorý berieme ako prichádzajúce zrážky */
const MIN_CELLS = 2;
const SLOT_MINUTES = 180;
/** rýchlejší posun je artefakt (šum, rušenie), nie skutočný pohyb zrážok */
const MAX_SPEED_KMH = 100;
const KM_LAT = D_LAT * 111.2;

export type RadarField = { v: Float32Array; time: number };

function rowOf(lat: number): number {
  return Math.floor((DOM.maxLat - lat) / D_LAT);
}
function colOf(lon: number): number {
  return Math.floor((lon - DOM.minLon) / D_LON);
}

/** Prevedie snímok SHMÚ (dBZ, mercator) na hrubú mriežku maxím odrazivosti. */
export async function loadField(file: string): Promise<RadarField> {
  const { fetchShmuGrid } = await import("./shmu-radar.server");
  const src = await fetchShmuGrid(file);
  const v = new Float32Array(ROWS * COLS);
  const yTop = Math.atanh(Math.sin((src.bounds.north * Math.PI) / 180));
  const yBottom = Math.atanh(Math.sin((src.bounds.south * Math.PI) / 180));
  for (let py = 0; py < src.rows; py++) {
    const y = yTop - ((py + 0.5) / src.rows) * (yTop - yBottom);
    const r = rowOf((Math.asin(Math.tanh(y)) * 180) / Math.PI);
    if (r < 0 || r >= ROWS) continue;
    for (let px = 0; px < src.cols; px++) {
      const d = src.dbz[py * src.cols + px]!;
      if (!(d >= RAIN_DBZ)) continue;
      const lon = src.bounds.west + ((px + 0.5) / src.cols) * (src.bounds.east - src.bounds.west);
      const c = colOf(lon);
      if (c < 0 || c >= COLS) continue;
      const i = r * COLS + c;
      if (d > v[i]!) v[i] = d;
    }
  }
  return { v: despeckle(v), time: Date.parse(src.time) };
}

/**
 * Odstráni osamotené bunky (rušenie, odrazy od terénu): bunka ostane,
 * len ak má aspoň 2 zrážkových susedov z 8.
 */
export function despeckle(v: Float32Array): Float32Array {
  const out = new Float32Array(v.length);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = v[r * COLS + c]!;
      if (!(x > 0)) continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && at(v, r + dr, c + dc) > 0) n++;
      if (n >= 2) out[r * COLS + c] = x;
    }
  }
  return out;
}

const at = (f: Float32Array, r: number, c: number) =>
  r < 0 || r >= ROWS || c < 0 || c >= COLS ? 0 : f[r * COLS + c]!;

/**
 * Posun (v bunkách) zrážkového poľa zo staršieho na novší snímok v danom okne –
 * hľadá sa posun s najmenším priemerným rozdielom odrazivosti.
 */
export function estimateShift(
  older: Float32Array,
  newer: Float32Array,
  box: { r0: number; r1: number; c0: number; c1: number },
): { dr: number; dc: number } | null {
  let rainCells = 0;
  for (let r = box.r0; r < box.r1; r++)
    for (let c = box.c0; c < box.c1; c++) if (at(older, r, c) > 0) rainCells++;
  if (rainCells < 12) return null;

  let best: { dr: number; dc: number; err: number } | null = null;
  for (let dr = -MAX_SHIFT; dr <= MAX_SHIFT; dr++) {
    for (let dc = -MAX_SHIFT; dc <= MAX_SHIFT; dc++) {
      let err = 0;
      let n = 0;
      for (let r = box.r0; r < box.r1; r++) {
        for (let c = box.c0; c < box.c1; c++) {
          const a = at(older, r, c);
          const b = at(newer, r + dr, c + dc);
          if (a === 0 && b === 0) continue;
          err += Math.abs(Math.max(0, a - 15) - Math.max(0, b - 15));
          n++;
        }
      }
      if (!n) continue;
      // mierne zvýhodníme menší posun (stabilita pri rovnakej chybe)
      const score = err / n + 0.05 * Math.hypot(dr, dc);
      if (!best || score < best.err) best = { dr, dc, err: score };
    }
  }
  return best ? { dr: best.dr, dc: best.dc } : null;
}

/** Najväčšia odrazivosť a počet zrážkových buniek v kruhu okolo bodu. */
function patch(f: Float32Array, r: number, c: number): { max: number; cells: number } {
  let max = 0;
  let cells = 0;
  const rr = Math.round(r);
  const cc = Math.round(c);
  for (let dr = -RADIUS; dr <= RADIUS; dr++) {
    for (let dc = -RADIUS; dc <= RADIUS; dc++) {
      if (dr * dr + dc * dc > RADIUS * RADIUS + 1) continue;
      const v = at(f, rr + dr, cc + dc);
      if (v > 0) {
        cells++;
        if (v > max) max = v;
      }
    }
  }
  return { max, cells };
}

export type RadarForecast = { inMinutes: number; maxDbz: number };
export type RadarMotion = { dr: number; dc: number; dt: number };

/** Prší v bode (aspoň jedna zrážková bunka v okolí ~9 km)? */
export function rainingAt(f: RadarField, lat: number, lon: number): boolean {
  return patch(f.v, rowOf(lat), colOf(lon)).cells > 0;
}

/** Pohyb zrážkového poľa v okolí bodu medzi dvoma snímkami (null = nevieme / stojí). */
export function motionAt(
  older: RadarField,
  newer: RadarField,
  lat: number,
  lon: number,
): RadarMotion | null {
  const r = rowOf(lat);
  const c = colOf(lon);
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  const dt = (newer.time - older.time) / 60_000;
  if (!(dt >= 4 && dt <= 30)) return null;
  const box = {
    r0: Math.max(0, r - WINDOW),
    r1: Math.min(ROWS, r + WINDOW),
    c0: Math.max(0, c - WINDOW),
    c1: Math.min(COLS, c + WINDOW),
  };
  // pohyb len z okolia okresu – bez dosť zrážok nablízku nič nepredpovedáme
  const shift = estimateShift(older.v, newer.v, box);
  if (!shift || (shift.dr === 0 && shift.dc === 0)) return null;
  const km = Math.hypot(
    shift.dr * KM_LAT,
    shift.dc * D_LON * 111.2 * Math.cos((lat * Math.PI) / 180),
  );
  if ((km / dt) * 60 > MAX_SPEED_KMH) return null;
  return { ...shift, dt };
}

/**
 * Príchod zrážok k bodu pri danom pohybe: posúva novší snímok proti smeru pohybu.
 * Snímok SHMÚ je pri behu 10–15 min starý, preto zrážky, ktoré podľa neho už
 * „mali doraziť“ (najviac pred 10 min), hlásime ako práve začínajúce (0 min).
 */
export function arrivalAt(
  older: RadarField,
  newer: RadarField,
  lat: number,
  lon: number,
  m: RadarMotion,
  now = Date.now(),
): RadarForecast | null {
  const r = rowOf(lat);
  const c = colOf(lon);
  if (patch(newer.v, r, c).cells > 0) return null; // už prší
  const age = (now - newer.time) / 60_000;
  for (let lead = 5; lead <= LEAD_MAX + age; lead += 5) {
    // odkiaľ k bodu za `lead` minút dorazí zrážkové pole
    const k = lead / m.dt;
    const p = patch(newer.v, r - m.dr * k, c - m.dc * k);
    if (p.cells < MIN_CELLS) continue;
    // to isté pole musí byť aj na staršom snímku o krok ďalej (nie náhodný záblesk)
    if (patch(older.v, r - m.dr * (k + 1), c - m.dc * (k + 1)).cells < MIN_CELLS) continue;
    const inMinutes = Math.round(lead - age);
    if (inMinutes < -LATE_MAX) return null; // podľa pohybu už dávno prší – nech to zachytia stanice
    if (inMinutes > LEAD_MAX) return null;
    return { inMinutes: Math.max(0, inMinutes), maxDbz: p.max };
  }
  return null;
}

/**
 * Predpoveď príchodu zrážok k bodu.
 * Vracia null, ak v bode už prší alebo zrážky do 45 minút neprídu.
 */
export function forecastArrival(
  older: RadarField,
  newer: RadarField,
  lat: number,
  lon: number,
  now = Date.now(),
): RadarForecast | null {
  const r = rowOf(lat);
  const c = colOf(lon);
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  if (patch(newer.v, r, c).cells > 0) return null;
  const m = motionAt(older, newer, lat, lon);
  return m ? arrivalAt(older, newer, lat, lon, m, now) : null;
}

/**
 * Predpoveď pre celý okres z bodov rozložených po jeho území (nie len stred):
 * ak už prší aspoň v tretine bodov, okres „už zmokol“; inak najskorší príchod.
 */
export function forecastOkres(
  older: RadarField,
  newer: RadarField,
  points: Array<{ lat: number; lon: number }>,
  center: { lat: number; lon: number },
  now = Date.now(),
): RadarForecast | null {
  if (!points.length) return null;
  const raining = points.filter((p) => rainingAt(newer, p.lat, p.lon)).length;
  if (raining * 3 >= points.length) return null;
  const m = motionAt(older, newer, center.lat, center.lon);
  if (!m) return null;
  let best: RadarForecast | null = null;
  for (const p of points) {
    const f = arrivalAt(older, newer, p.lat, p.lon, m, now);
    if (f && (!best || f.inMinutes < best.inMinutes)) best = f;
  }
  return best;
}

/** Body rozložené po území okresu (mriežka ~12 km + stred). */
export function okresPoints(
  geometry: { type: string; coordinates: unknown } | null | undefined,
  center: { lat: number; lon: number },
): Array<{ lat: number; lon: number }> {
  const out = [center];
  if (!geometry) return out;
  const polys = (
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
  ) as number[][][][];
  const inRing = (x: number, y: number, ring: number[][]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      if (yi! > y !== yj! > y && x < ((xj! - xi!) * (y - yi!)) / (yj! - yi!) + xi!)
        inside = !inside;
    }
    return inside;
  };
  let minLat = 90,
    maxLat = -90,
    minLon = 180,
    maxLon = -180;
  for (const poly of polys)
    for (const [x, y] of poly[0] ?? []) {
      minLat = Math.min(minLat, y!);
      maxLat = Math.max(maxLat, y!);
      minLon = Math.min(minLon, x!);
      maxLon = Math.max(maxLon, x!);
    }
  const sLat = D_LAT * 2.75;
  const sLon = D_LON * 2.75;
  for (let la = minLat + sLat / 2; la < maxLat; la += sLat)
    for (let lo = minLon + sLon / 2; lo < maxLon; lo += sLon)
      if (polys.some((poly) => inRing(lo, la, poly[0] ?? []))) out.push({ lat: la, lon: lo });
  return out;
}

/** Druh zrážok (dážď / dážď so snehom / sneženie) v sledovaných okresoch z teplôt staníc SHMÚ. */
async function okresKinds(origin: string, okresy: string[]): Promise<Map<string, DistrictKind>> {
  const { fetchShmuReadings } = await import("./shmu-current.server");
  const { loadDistricts, resolveOkres } = await import("./lightning.server");
  const [readings, districts] = await Promise.all([fetchShmuReadings(), loadDistricts(origin)]);
  const centers = okresy.flatMap((name) => {
    const c = findDistrict("SK", name);
    return c ? [{ name, lat: c.lat, lon: c.lon }] : [];
  });
  return kindsByDistrict(
    freshTempPoints(readings),
    (lat, lon) => {
      const o = resolveOkres(districts, lat, lon);
      return o ? canonicalOkres("SK", o) : null;
    },
    centers,
  );
}

/* ───────────────────────── stanice ───────────────────────── */

export type StationStart = { okres: string; name: string; mm: number };

/** Stanice, kde za posledných 10 min napršalo ≥ 0,2 mm a 30 min predtým nie. */
export async function stationStarts(origin: string): Promise<StationStart[]> {
  const { fetchShmuRowsWindow } = await import("./shmu-current.server");
  const { loadDistricts, resolveOkres } = await import("./lightning.server");
  const rows = await fetchShmuRowsWindow(45);
  const byStation = new Map<number, Map<number, number>>();
  for (const r of rows) {
    if (r.rain == null || r.rain < 0 || r.rain > 20) continue;
    const m = byStation.get(r.ind) ?? new Map<number, number>();
    m.set(r.time, r.rain); // rovnaká minúta môže byť vo viacerých súboroch
    byStation.set(r.ind, m);
  }
  const now = Date.now();
  const hits: Array<{ ind: number; mm: number }> = [];
  for (const [ind, m] of byStation) {
    const times = [...m.keys()];
    const last = Math.max(...times);
    if (now - last > 25 * 60_000) continue;
    let recent = 0;
    let before = 0;
    let beforeMinutes = 0;
    for (const [t, mm] of m) {
      const ago = last - t;
      if (ago < 10 * 60_000) recent += mm;
      else if (ago < 40 * 60_000) {
        before += mm;
        beforeMinutes++;
      }
    }
    // bez dostatočnej histórie nevieme povedať, že pršať „začalo“
    if (beforeMinutes < 20) continue;
    if (recent >= 0.2 && before < 0.1) hits.push({ ind, mm: recent });
  }
  if (!hits.length) return [];
  const districts = await loadDistricts(origin);
  const out: StationStart[] = [];
  for (const h of hits) {
    const st = SHMU_STATION_MAP[h.ind];
    if (!st) continue;
    const okres = resolveOkres(districts, st.lat, st.lon);
    if (okres) out.push({ okres, name: st.name, mm: Math.round(h.mm * 10) / 10 });
  }
  return out;
}

/* ───────────────────────── odoslanie ───────────────────────── */

/** Okresy na Slovensku, ktoré si niekto zvolil (domov alebo obľúbené miesto). */
async function watchedOkresy(supabaseAdmin: AdminClient): Promise<string[]> {
  // len prihlásení s push odberom a zapnutou voľbou; názvy zjednotené s okresmi
  const { watchedNowcastOkresy } = await import("./push-targeting.server");
  const list = await watchedNowcastOkresy(supabaseAdmin);
  return [
    ...new Set(
      list
        .filter((w) => w.country === "SK")
        .map((w) => canonicalOkres("SK", w.okres))
        .filter((o): o is string => !!o),
    ),
  ];
}

async function notify(
  supabaseAdmin: AdminClient,
  okres: string,
  title: string,
  body: string,
  severe: boolean,
): Promise<number> {
  const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
  const subs = await selectSubscribers(supabaseAdmin, "nowcast", okres, { severe, country: "SK" });
  if (!subs.length) return 0;
  if (!(await claimPushSlot(supabaseAdmin, `SK:nowcast:${okres}`, SLOT_MINUTES))) return 0;
  const { sendPushToAll } = await import("./notifications.server");
  const { removed } = await sendPushToAll(subs, { title, body, url: "/zrazky" }, { area: okres });
  if (removed.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
  return subs.length - removed.length;
}

export async function runRainAlerts(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<Record<string, unknown>> {
  // Keep existing preferences, but do not read sources or enqueue any push.
  if (!RAIN_ALERTS_AVAILABLE) return { disabled: true, sent: 0 };
  const okresy = await watchedOkresy(supabaseAdmin);
  if (!okresy.length) return { okresy: 0 };
  const watched = new Set(okresy);

  let radar = 0;
  let stations = 0;
  let sent = 0;
  const errors: string[] = [];

  // druh zrážok podľa teploty; bez meraní ostáva všeobecné „zrážky“
  let kinds = new Map<string, DistrictKind>();
  try {
    kinds = await okresKinds(origin, okresy);
  } catch (e) {
    errors.push(`teploty: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 1) radar – najnovší snímok a snímok ~10 min starší
  try {
    const { listShmuFrames } = await import("./shmu-radar.server");
    const frames = await listShmuFrames(4);
    const newest = frames[frames.length - 1];
    const prev = frames[frames.length - 3] ?? frames[frames.length - 2];
    if (newest && prev && Date.now() - Date.parse(newest.time) < 25 * 60_000) {
      const { loadDistricts } = await import("./lightning.server");
      const { normalizeOkres } = await import("./okres-neighbors");
      const [older, newer, districts] = await Promise.all([
        loadField(prev.file),
        loadField(newest.file),
        loadDistricts(origin),
      ]);
      for (const okres of okresy) {
        const center = findDistrict("SK", okres);
        if (!center) continue;
        const feature = districts.find(
          (d) => normalizeOkres(String(d.properties?.name ?? "")) === normalizeOkres(okres),
        );
        const points = okresPoints(
          feature?.geometry as { type: string; coordinates: unknown } | undefined,
          center,
        );
        const f = forecastOkres(older, newer, points, center);
        if (!f) continue;
        radar++;
        const mins = Math.round(f.inMinutes / 5) * 5;
        const text = radarAlertText(okres, mins, f.maxDbz, kinds.get(okres) ?? null);
        sent += await notify(supabaseAdmin, okres, text.title, text.body, f.maxDbz >= 40);
      }
    }
  } catch (e) {
    errors.push(`radar: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 2) stanice – v okrese práve začalo pršať
  try {
    const starts = await stationStarts(origin);
    const seen = new Set<string>();
    for (const s of starts) {
      const name = canonicalOkres("SK", s.okres);
      if (!name || !watched.has(name) || seen.has(name)) continue;
      s.okres = name;
      seen.add(name);
      stations++;
      const text = stationAlertText(s.okres, s.name, s.mm, kinds.get(s.okres) ?? null);
      sent += await notify(supabaseAdmin, s.okres, text.title, text.body, false);
    }
  } catch (e) {
    errors.push(`stanice: ${e instanceof Error ? e.message : String(e)}`);
  }

  return { okresy: okresy.length, radar, stations, sent, errors };
}
