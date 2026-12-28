import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { allRows } from "@/lib/all-rows";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";

/** Zmena veličiny za poslednú hodinu pre jednotlivé stanice (id -> rozdiel). */
export type StationTrends = Record<string, number>;

const MIN_GAP_MIN = 40;
const MAX_GAP_MIN = 100;

type Sample = { t: number; v: number };

/**
 * Z 10-minútových záznamov vyberie pre každú stanicu posledné meranie a meranie
 * spred zhruba hodiny a vráti ich rozdiel (zaokrúhlený na 0,1). Stanice bez
 * použiteľného páru meraní sa vynechajú.
 */
export function hourTrends(
  rows: { station_id: string; measured_at: string; value: unknown }[],
): StationTrends {
  const byStation = new Map<string, Sample[]>();
  for (const r of rows) {
    const t = new Date(r.measured_at).getTime();
    const v = r.value == null ? NaN : Number(r.value);
    if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const list = byStation.get(r.station_id);
    if (list) list.push({ t, v });
    else byStation.set(r.station_id, [{ t, v }]);
  }

  const out: StationTrends = {};
  for (const [id, list] of byStation) {
    list.sort((a, b) => a.t - b.t);
    const last = list[list.length - 1];
    if (!last || list.length < 2) continue;
    let ref: Sample | null = null;
    let bestDiff = Infinity;
    for (const p of list) {
      const gap = (last.t - p.t) / 60_000;
      if (gap < MIN_GAP_MIN || gap > MAX_GAP_MIN) continue;
      const diff = Math.abs(gap - 60);
      if (diff < bestDiff) {
        bestDiff = diff;
        ref = p;
      }
    }
    if (!ref) continue;
    out[id] = Math.round((last.v - ref.v) * 10) / 10;
  }
  return out;
}

type HistoryTable =
  | "station_history"
  | "cz_station_history"
  | "at_station_history"
  | "pl_station_history"
  | "hu_station_history";

async function loadTrends(
  column: "temp" | "pressure",
  table: HistoryTable = "station_history",
): Promise<StationTrends> {
  const supabase = createServerSupabaseClient();
  const since = new Date(Date.now() - 150 * 60_000).toISOString();
  const rows = await allRows((from, to) =>
    supabase
      .from(table)
      .select(`station_id, measured_at, ${column}`)
      .gte("measured_at", since)
      .not(column, "is", null)
      .order("measured_at", { ascending: false })
      .order("station_id")
      .range(from, to),
  ).catch(() => []);
  if (!rows.length) return {};
  return hourTrends(
    (rows as unknown as Record<string, unknown>[]).map((r) => ({
      station_id: r.station_id as string,
      measured_at: r.measured_at as string,
      value: r[column],
    })),
  );
}

/** Zmena teploty za poslednú hodinu (°C). */
export const getStationTrends = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationTrends> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    return cached("station-trends", 3 * 60_000, () => loadTrends("temp"));
  },
);

/** Tlaková bilancia: zmena tlaku za poslednú hodinu (hPa). */
export const getStationPressureTrends = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationTrends> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    return cached("station-pressure-trends", 3 * 60_000, () => loadTrends("pressure"));
  },
);

const NEIGHBOR_TABLES = [
  ["CZ", "cz_station_history"],
  ["AT", "at_station_history"],
  ["PL", "pl_station_history"],
  ["HU", "hu_station_history"],
] as const;

/** Hodinová zmena na staniciach susedov, kľúč „<krajina>:<id stanice>“. */
async function loadNeighborTrends(column: "temp" | "pressure"): Promise<StationTrends> {
  const parts = await Promise.all(
    NEIGHBOR_TABLES.map(async ([cc, table]) => {
      const trends = await loadTrends(column, table).catch(() => ({}));
      return Object.entries(trends).map(([id, v]) => [`${cc}:${id}`, v] as const);
    }),
  );
  return Object.fromEntries(parts.flat());
}

/**
 * Tlaková bilancia staníc susedných krajín (CZ, AT, PL, HU) pre výrez
 * „Slovensko a okolie“. Kľúč je „<krajina>:<id stanice>“, lebo id sa
 * medzi krajinami môžu opakovať. Merania sa ukladajú každých 30 minút.
 */
export const getNeighborPressureTrends = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationTrends> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=600");
    return cached("neighbor-pressure-trends", 10 * 60_000, () => loadNeighborTrends("pressure"));
  },
);

/** Teplotná bilancia staníc susedných krajín pre výrez „Slovensko a okolie“. */
export const getNeighborTempTrends = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationTrends> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=600");
    return cached("neighbor-temp-trends", 10 * 60_000, () => loadNeighborTrends("temp"));
  },
);
