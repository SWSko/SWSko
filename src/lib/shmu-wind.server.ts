import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { loadShmuRows, recentShmuPaths } from "@/lib/shmu-files.server";

/**
 * Server-only čítanie posledných 1-minútových meraní vetra zo SHMÚ open data.
 * Vracia najnovší náraz vetra pre každú stanicu.
 */
export type GustReading = {
  stationId: number;
  name: string;
  lat: number;
  lon: number;
  gust: number;
  /** smer vetra pri maximálnom náraze [°] */
  windDir?: number | null;
  measuredAt: string;
};

export type MinuteRow = {
  ind_kli?: number;
  minuta?: string;
  vie_max_rych?: number | null;
  vie_smer_max_rych?: number | null;
  vie_pr_smer?: number | null;
};

function rowDir(r: MinuteRow): number | null {
  const d = r.vie_smer_max_rych ?? r.vie_pr_smer;
  return typeof d === "number" && Number.isFinite(d) ? d : null;
}

/**
 * Najsilnejší náraz vetra každej stanice za posledných `minutes` minút —
 * vrátane slabých hodnôt, aby sa dala vykresliť aktuálna situácia na mape.
 */
export async function fetchGustsWindow(minutes = 10): Promise<GustReading[]> {
  // rezerva: súbory vychádzajú nepravidelne a niektoré obsahujú len pár staníc
  const paths = await recentShmuPaths(Math.ceil(minutes / 5) + 3);
  const rows = await loadShmuRows<MinuteRow>(paths);
  // SHMÚ zverejňuje s niekoľkominútovým oneskorením: okno sa počíta od
  // najnovšieho merania, inak by z neho vypadli stanice s aktuálnymi dátami
  const newest = newestGustTime(rows);
  if (newest == null || Date.now() - newest > MAX_PUBLISH_LAG_MS) return [];
  return strongestGusts(rows, Math.min(newest, Date.now()) - minutes * 60_000);
}

/** Staršie dáta už nie sú „aktuálna situácia“ — ide o výpadok zdroja. */
const MAX_PUBLISH_LAG_MS = 30 * 60_000;

function newestGustTime(rows: MinuteRow[]): number | null {
  let newest = -Infinity;
  for (const r of rows) {
    if (typeof r.vie_max_rych !== "number" || !r.minuta) continue;
    const at = new Date(`${r.minuta}Z`).getTime();
    if (Number.isFinite(at) && at > newest) newest = at;
  }
  return Number.isFinite(newest) ? newest : null;
}

/** Najsilnejší náraz každej stanice z riadkov nameraných od `cutoff`. */
export function strongestGusts(rows: MinuteRow[], cutoff: number): GustReading[] {
  const best = new Map<number, { at: number; iso: string; gust: number; dir: number | null }>();
  for (const r of rows) {
    if (typeof r.ind_kli !== "number" || typeof r.vie_max_rych !== "number" || !r.minuta) continue;
    if (!Number.isFinite(r.vie_max_rych)) continue;
    // SHMÚ uvádza čas merania (minuta) v UTC
    const at = new Date(`${r.minuta}Z`).getTime();
    if (!Number.isFinite(at) || at < cutoff) continue;
    const prev = best.get(r.ind_kli);
    if (!prev || prev.gust < r.vie_max_rych) {
      best.set(r.ind_kli, {
        at,
        iso: new Date(at).toISOString(),
        gust: r.vie_max_rych,
        dir: rowDir(r),
      });
    }
  }

  const out: GustReading[] = [];
  for (const [ind, v] of best) {
    const station = SHMU_STATION_MAP[ind];
    if (!station) continue;
    out.push({
      stationId: ind,
      name: station.name,
      lat: station.lat,
      lon: station.lon,
      gust: v.gust,
      windDir: v.dir,
      measuredAt: v.iso,
    });
  }
  return out;
}

/** Rozsah „posledných“ nárazov — toľko minút niesol jeden bežný súbor. */
const LATEST_WINDOW_MS = 15 * 60_000;

/**
 * Najsilnejší náraz každej stanice v posledných ~15 minútach dostupných dát.
 * Okno sa počíta od najnovšieho merania, nie od jedného posledného súboru,
 * ktorý môže obsahovať len pár staníc.
 */
export async function fetchLatestGusts(): Promise<GustReading[]> {
  const rows = await loadShmuRows<MinuteRow>(await recentShmuPaths(5));
  const newest = newestGustTime(rows);
  if (newest == null) return [];
  return strongestGusts(rows, newest - LATEST_WINDOW_MS);
}
