/**
 * Návrh upozornení na vietor po okresoch z modelu ICON-EU (Open-Meteo).
 * Počíta sa v prehliadači admina (nie na serveri – zdieľaná IP servera dostáva od Open-Meteo 429).
 * Admin návrh skontroluje, upraví a až potom zverejní.
 */
import { DISTRICT_CENTERS } from "./district-centers";

export const MODEL_WIND_LABELS = ["65–90 km/h", "90–110 km/h", "nad 110 km/h"];
/** Iné farby ako SHMÚ (žltá/oranžová/červená), aby sa to nepomýlilo s oficiálnymi výstrahami. */
export const MODEL_WIND_COLORS = ["#22D3EE", "#A855F7", "#6B21A8"];
/** Hranice nárazov [km/h] pre 1., 2. a 3. stupeň. */
export const GUST_THRESHOLDS = [65, 90, 110];
/** Body od tejto výšky sa počítajú ako „hory" (hrebene 800–1000 m dávajú v ICON-EU ojedinelé špičky). */
export const MOUNTAIN_ELEV = 800;
/** Podiel bodov nižších polôh, ktoré musia stupeň dosiahnuť (aby okres nefarbil jeden bod). */
const LOW_SHARE = 0.3;
export const MOUNTAIN_NOTE = "na horách";

/** Krok mriežky v stupňoch (~17 × 11 km, ~320 bodov). Open-Meteo zdarma: ~600 miest za minútu. */
const GRID_STEP = 0.15;
/** Open-Meteo: počet miest v jednej požiadavke. */
const BATCH = 100;

export function gustLevel(kmh: number): number {
  let lvl = 0;
  GUST_THRESHOLDS.forEach((t, i) => {
    if (kmh >= t) lvl = i + 1;
  });
  return lvl;
}

type Geometry = { type: string; coordinates: unknown };
export type DistrictFeature = { properties?: { name?: string } | null; geometry?: Geometry | null };

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function polygonContains(coords: number[][][], lon: number, lat: number): boolean {
  if (!coords.length || !ringContains(coords[0], lon, lat)) return false;
  for (let i = 1; i < coords.length; i++) if (ringContains(coords[i], lon, lat)) return false;
  return true;
}

function featureContains(f: DistrictFeature, lon: number, lat: number): boolean {
  const g = f.geometry;
  if (!g) return false;
  if (g.type === "Polygon") return polygonContains(g.coordinates as number[][][], lon, lat);
  if (g.type === "MultiPolygon")
    return (g.coordinates as number[][][][]).some((p) => polygonContains(p, lon, lat));
  return false;
}

export type SamplePoint = { okres: string; lat: number; lon: number };

/** Body mriežky vo vnútri okresov + stred každého okresu (aby mal bod aj malý okres). */
export function samplePoints(features: DistrictFeature[], step = GRID_STEP): SamplePoint[] {
  const pts: SamplePoint[] = [];
  const names = new Set<string>();
  for (const f of features) {
    const name = f.properties?.name;
    if (!name) continue;
    names.add(name);
    const coords: number[][] = [];
    const g = f.geometry;
    if (g?.type === "Polygon") coords.push(...(g.coordinates as number[][][])[0]);
    if (g?.type === "MultiPolygon")
      for (const p of g.coordinates as number[][][][]) coords.push(...p[0]);
    if (!coords.length) continue;
    const lons = coords.map((c) => c[0]);
    const lats = coords.map((c) => c[1]);
    const lat0 = Math.ceil(Math.min(...lats) / step) * step;
    const lon0 = Math.ceil(Math.min(...lons) / step) * step;
    for (let lat = lat0; lat <= Math.max(...lats); lat += step)
      for (let lon = lon0; lon <= Math.max(...lons); lon += step)
        if (featureContains(f, lon, lat))
          pts.push({ okres: name, lat: +lat.toFixed(3), lon: +lon.toFixed(3) });
  }
  for (const c of DISTRICT_CENTERS)
    if (names.has(c.name)) pts.push({ okres: c.name, lat: c.lat, lon: c.lon });
  return pts;
}

export type PointGust = SamplePoint & { elev: number; max: number; at: string | null };

/** Najvyšší náraz ICON-EU v každom bode v okne [from, to]. */
export async function fetchIconEuGusts(
  points: SamplePoint[],
  from: Date,
  to: Date,
  fetcher: typeof fetch = fetch,
): Promise<PointGust[]> {
  const out: PointGust[] = [];
  const days = Math.min(5, Math.max(1, Math.ceil((to.getTime() - Date.now()) / 86_400_000) + 1));
  for (let i = 0; i < points.length; i += BATCH) {
    const batch = points.slice(i, i + BATCH);
    const url =
      "https://api.open-meteo.com/v1/forecast" +
      `?latitude=${batch.map((p) => p.lat).join(",")}` +
      `&longitude=${batch.map((p) => p.lon).join(",")}` +
      `&hourly=wind_gusts_10m&models=icon_eu&wind_speed_unit=kmh&timezone=GMT&forecast_days=${days}`;
    const res = await fetcher(url);
    if (res.status === 429)
      throw new Error("Open-Meteo dočasne obmedzil počet požiadaviek, skús to znova o minútu.");
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const json = (await res.json()) as unknown;
    const list = (Array.isArray(json) ? json : [json]) as Array<{
      elevation?: number;
      hourly?: { time?: string[]; wind_gusts_10m?: (number | null)[] };
    }>;
    batch.forEach((p, k) => {
      const r = list[k];
      const times = r?.hourly?.time ?? [];
      const gusts = r?.hourly?.wind_gusts_10m ?? [];
      let max = 0;
      let at: string | null = null;
      times.forEach((t, j) => {
        const ms = Date.parse(`${t}Z`);
        const g = gusts[j];
        if (g == null || ms < from.getTime() || ms > to.getTime()) return;
        if (g > max) {
          max = g;
          at = `${t}Z`;
        }
      });
      out.push({ ...p, elev: r?.elevation ?? 0, max, at });
    });
  }
  return out;
}

export type OkresWind = {
  level: number;
  /** „na horách", ak stupeň dosahujú len body od MOUNTAIN_ELEV */
  note: string | null;
  maxKmh: number;
  at: string | null;
};

/**
 * Reprezentatívny náraz nižších polôh: hodnota, ktorú dosahuje ~30 % bodov,
 * pri 2+ bodoch nikdy nie jediný najvyšší bod (ojedinelé špičky modelu).
 */
function representative(pts: PointGust[]): PointGust | null {
  if (!pts.length) return null;
  const s = [...pts].sort((a, b) => b.max - a.max);
  return s[Math.min(s.length - 1, Math.max(1, Math.ceil(s.length * LOW_SHARE) - 1))];
}

/**
 * Stupeň okresu = vyšší z (nižšie polohy – reprezentatívny bod, hory – najvyšší bod).
 * Ak ho dosahujú len hory, okres sa vyfarbí celý s poznámkou „na horách" (ako SHMÚ).
 * Stupeň sa počíta zo zaokrúhlenej hodnoty, aby sedel s číslom, ktoré admin vidí.
 */
export function classifyOkresy(points: PointGust[]): Record<string, OkresWind> {
  const by = new Map<string, PointGust[]>();
  for (const p of points) by.set(p.okres, [...(by.get(p.okres) ?? []), p]);
  const out: Record<string, OkresWind> = {};
  for (const [okres, pts] of by) {
    const low = representative(pts.filter((p) => p.elev < MOUNTAIN_ELEV));
    const mtn = pts
      .filter((p) => p.elev >= MOUNTAIN_ELEV)
      .reduce<PointGust | null>((a, b) => (!a || b.max > a.max ? b : a), null);
    const lowLevel = low ? gustLevel(Math.round(low.max)) : 0;
    const mtnLevel = mtn ? gustLevel(Math.round(mtn.max)) : 0;
    const level = Math.max(lowLevel, mtnLevel);
    if (!level) continue;
    const top = (mtnLevel > lowLevel ? mtn : low) as PointGust;
    const note =
      mtnLevel <= lowLevel
        ? null
        : lowLevel
          ? `${MOUNTAIN_NOTE}, nižšie polohy ${lowLevel}. stupeň`
          : MOUNTAIN_NOTE;
    out[okres] = { level, note, maxKmh: Math.round(top.max), at: top.at };
  }
  return out;
}
