import { allRows } from "@/lib/all-rows";
import { SNOW_JAV } from "./snow";
/**
 * Serverový výpočet prehľadu „Tu a teraz“ pre zadané GPS súradnice.
 * Poloha sa nikam neukladá — použije sa len na výpočet vzdialeností.
 */
import { erodeLevels, forEachCluster, clusterPasses, robustLevel } from "./precip-clusters";
import { activeReportsFilter } from "./report-validity";
import { cellSizeKm } from "./precip-field";
import { fetchShmuPrecipGrid } from "./precip.server";
import { loadObce, nearestObec } from "./obce.server";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { fetchShmuReadings } from "./shmu-current.server";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type HereNowStation = {
  name: string;
  km: number;
  dir: string;
  temp: number | null;
  wind: number | null;
  gust: number | null;
  windDir: number | null;
  obsTime: string;
};

export type HereNowReport = {
  typ: string;
  lokalita: string | null;
  okres: string | null;
  km: number;
  dir: string;
  createdAt: string;
  isAuto: boolean;
};

export type HereNowHint = {
  kind: "rain" | "storm";
  km: number;
  dir: string;
  text: string;
  okres?: string | null;
};

export type HereNow = {
  place: { name: string; okres: string; km: number } | null;
  okres: string | null;
  temp: { value: number; station: string; km: number; obsTime: string } | null;
  stations: HereNowStation[];
  reports: HereNowReport[];
  hints: HereNowHint[];
  radarOutage: boolean;
};

const KM_LAT = 111.13;

export function distKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const kx = Math.cos((((aLat + bLat) / 2) * Math.PI) / 180) * 111.32;
  return Math.hypot((aLon - bLon) * kx, (aLat - bLat) * KM_LAT);
}

const DIRS = [
  "severne",
  "severovýchodne",
  "východne",
  "juhovýchodne",
  "južne",
  "juhozápadne",
  "západne",
  "severozápadne",
];

/** Smer z bodu používateľa k cieľu, slovom (8 svetových strán). */
export function bearingWord(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): string {
  const dy = (toLat - fromLat) * KM_LAT;
  const dx = (toLon - fromLon) * Math.cos((fromLat * Math.PI) / 180) * 111.32;
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  const idx = Math.round(((deg + 360) % 360) / 45) % 8;
  return DIRS[idx]!;
}

/** Zaokrúhlenie vzdialenosti na 5 km (pod 5 km necháme presnejšie). */
export function roundKm(km: number): number {
  return km < 5 ? Math.round(km) : Math.round(km / 5) * 5;
}

const REPORT_RADIUS_KM = 50;
const RAIN_RADIUS_KM = 100;
const STORM_RADIUS_KM = 150;

export async function buildHereNow(
  supabase: SupabaseClient<Database>,
  origin: string,
  lat: number,
  lon: number,
): Promise<HereNow> {
  const now = Date.now();

  const [readings, obce, districts, reportsRes, strikesRes, grid] = await Promise.all([
    fetchShmuReadings().catch(() => []),
    loadObce(origin).catch(() => []),
    loadDistricts(origin).catch(() => []),
    supabase
      .from("reports")
      .select("typ_javu, lokalita, okres, lat, lon, created_at, is_auto")
      .neq("typ_javu", SNOW_JAV)
      .or(activeReportsFilter(now))
      .order("created_at", { ascending: false })
      .limit(300),
    allRows((from, to) =>
      supabase
        .from("lightning_strikes")
        .select("lat, lon")
        .gte("struck_at", new Date(now - LIGHTNING_WINDOW_MS).toISOString())
        .order("struck_at", { ascending: false })
        .order("id")
        .range(from, to),
    )
      .then((data) => ({ data }))
      .catch(() => ({ data: [] })),
    fetchShmuPrecipGrid(0).catch(() => null),
  ]);

  const place = nearestObec(obce, lat, lon);
  const okres =
    (districts.length ? resolveOkres(districts, lat, lon) : null) ?? place?.okres ?? null;

  // stanice zoradené podľa vzdialenosti
  const withDist = readings
    .filter((r) => typeof r.lat === "number" && typeof r.lon === "number")
    .map((r) => ({ r, km: distKm(lat, lon, r.lat as number, r.lon as number) }))
    .sort((a, b) => a.km - b.km);

  const stations: HereNowStation[] = withDist.slice(0, 1).map(({ r, km }) => ({
    name: r.name,
    km: Math.round(km),
    dir: bearingWord(lat, lon, r.lat as number, r.lon as number),
    temp: r.temp,
    wind: r.wind ?? null,
    gust: r.gust ?? null,
    windDir: r.windDir ?? null,
    obsTime: r.obsTime,
  }));

  const nearestTemp = withDist[0];
  const temp = nearestTemp
    ? {
        value: nearestTemp.r.temp,
        station: nearestTemp.r.name,
        km: Math.round(nearestTemp.km),
        obsTime: nearestTemp.r.obsTime,
      }
    : null;

  // hlásenia v okolí 100 km (bez súradníc použijeme ťažisko okresu z obcí)
  const okresCenters = new Map<string, { lat: number; lon: number }>();
  for (const o of obce) {
    const c = okresCenters.get(o.o);
    if (c) {
      c.lat = (c.lat + o.lat) / 2;
      c.lon = (c.lon + o.lon) / 2;
    } else okresCenters.set(o.o, { lat: o.lat, lon: o.lon });
  }

  const reports: HereNowReport[] = [];
  for (const row of reportsRes.data ?? []) {
    const pos =
      row.lat != null && row.lon != null
        ? { lat: Number(row.lat), lon: Number(row.lon) }
        : row.okres
          ? okresCenters.get(row.okres)
          : undefined;
    if (!pos) continue;
    const km = distKm(lat, lon, pos.lat, pos.lon);
    if (km > REPORT_RADIUS_KM) continue;
    reports.push({
      typ: row.typ_javu,
      lokalita: row.lokalita ?? null,
      okres: row.okres ?? null,
      km: roundKm(km),
      dir: bearingWord(lat, lon, pos.lat, pos.lon),
      createdAt: row.created_at,
      isAuto: Boolean(row.is_auto),
    });
  }
  reports.sort((a, b) => a.km - b.km);
  reports.splice(5);

  const hints: HereNowHint[] = [];

  // najbližšie zrážkové echo z radaru SHMÚ — zohľadňujeme iba zhluky,
  // ktoré prejdú rovnakými plošnými prahmi ako na mape zrážok
  let radarOutage = false;
  if (grid) {
    const levels = erodeLevels(grid.levels, grid.cols, grid.rows);
    const best = {
      current: null as { km: number; lat: number; lon: number; level: number } | null,
    };
    const hasDistricts = districts.length > 0;

    forEachCluster(levels, grid.cols, grid.rows, (members) => {
      let latSum = 0;
      let strongCells = 0;
      const clusterLevels: number[] = [];
      let insideSk = !hasDistricts;
      for (const idx of members) {
        const cx = idx % grid.cols;
        const cy = (idx - cx) / grid.cols;
        const cLat = grid.latOf(cy);
        const cLon = grid.lonOf(cx);
        latSum += cLat;
        const level = levels[idx];
        clusterLevels.push(level);
        if (level >= 2) strongCells++;
        if (!insideSk && resolveOkres(districts, cLat, cLon)) {
          insideSk = true;
        }
      }
      if (!insideSk) return;

      const cLat = latSum / members.length;
      const size = cellSizeKm(cLat);
      const areaKm2 = members.length * size.w * size.h;
      const level = robustLevel(clusterLevels);
      if (!clusterPasses({ cells: members.length, areaKm2, strongCells, level })) return;

      for (const idx of members) {
        const cx = idx % grid.cols;
        const cy = (idx - cx) / grid.cols;
        const cellLat = grid.latOf(cy);
        const cellLon = grid.lonOf(cx);
        const km = distKm(lat, lon, cellLat, cellLon);
        const cellLevel = levels[idx];
        if (!best.current || km < best.current.km) {
          best.current = { km, lat: cellLat, lon: cellLon, level: cellLevel };
        }
      }
    });

    if (best.current) {
      const b = best.current;
      const dir = bearingWord(lat, lon, b.lat, b.lon);
      const km = roundKm(b.km);
      const what = b.level >= 2 ? "silné zrážky" : "zrážky";

      const far = b.km > RAIN_RADIUS_KM;
      hints.push({
        kind: "rain",
        km,
        dir,
        okres: null,
        text:
          km <= 3
            ? "Zrážky sú priamo nad tebou."
            : far
              ? `Najbližšie zrážky sú ${km} km ${dir} od teba.`
              : `${km} km ${dir} od teba sú ${what}.`,
      });
    }
  } else {
    radarOutage = true;
  }

  // najbližšia búrka (zhluk bleskov za posledných 15 minút)
  const strikes = (strikesRes.data ?? []).map((s) => ({ lat: Number(s.lat), lon: Number(s.lon) }));
  if (strikes.length) {
    let best: { km: number; lat: number; lon: number } | null = null;
    for (const s of strikes) {
      const km = distKm(lat, lon, s.lat, s.lon);
      if (km > STORM_RADIUS_KM) continue;
      if (!best || km < best.km) best = { km, lat: s.lat, lon: s.lon };
    }
    if (best) {
      const near = strikes.filter((s) => distKm(best!.lat, best!.lon, s.lat, s.lon) <= 20).length;
      const dir = bearingWord(lat, lon, best.lat, best.lon);
      const km = roundKm(best.km);
      const stormOkres = districts.length ? resolveOkres(districts, best.lat, best.lon) : null;
      const abroad = districts.length > 0 && !stormOkres;
      hints.push({
        kind: "storm",
        km,
        dir,
        okres: stormOkres,
        text:
          km <= 5
            ? `Búrka je priamo nad tebou (${near} výbojov za 15 min).`
            : abroad
              ? `${km} km ${dir} od teba je búrka za hranicami SR (${near} výbojov za 15 min).`
              : `${km} km ${dir} od teba je búrka (${near} výbojov za 15 min).`,
      });
    }
  }

  return {
    place: place ? { name: place.name, okres: place.okres, km: Math.round(place.distKm) } : null,
    okres,
    temp,
    stations,
    reports,
    hints,
    radarOutage,
  };
}
