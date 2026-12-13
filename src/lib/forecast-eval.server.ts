import type { SupabaseClient } from "@supabase/supabase-js";
import { aladinBase } from "@/lib/aladin";
import { openMeteoError } from "@/lib/open-meteo-error";
import {
  ALADIN_MODEL,
  EVAL_MODELS,
  EVAL_STATIONS,
  bratislavaDay,
  bratislavaHour,
  bratislavaMidnight,
  buildForecastEval,
  parseShmuPeriodEnd,
  type DayValues,
  type ForecastEval,
  type ForecastEvalRow,
  type ObservationRow,
} from "@/lib/forecast-eval";

const DAILY = {
  tmax: "temperature_2m_max",
  tmin: "temperature_2m_min",
  precip: "precipitation_sum",
  gust: "wind_gusts_10m_max",
} as const;

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

type ForecastInsert = {
  target_date: string;
  station_id: number;
  model: string;
  tmax: number | null;
  tmin: number | null;
  precip: number | null;
  gust: number | null;
  model_run: string | null;
};

/** Denné hodnoty všetkých modelov Open-Meteo v bodoch staníc pre jeden deň (jedna požiadavka). */
async function openMeteoRows(target: string): Promise<ForecastInsert[]> {
  const models = EVAL_MODELS.filter((m) => m.id !== ALADIN_MODEL);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${EVAL_STATIONS.map((s) => s.lat).join(",")}` +
    `&longitude=${EVAL_STATIONS.map((s) => s.lon).join(",")}` +
    `&daily=${Object.values(DAILY).join(",")}&models=${models.map((m) => m.id).join(",")}` +
    `&timezone=Europe%2FBratislava&start_date=${target}&end_date=${target}&wind_speed_unit=kmh`;
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw await openMeteoError("Predpovede modelov sa nepodarilo načítať.", res);
  const json = (await res.json()) as unknown;
  const list = (Array.isArray(json) ? json : [json]) as Array<{
    daily?: Record<string, unknown[]>;
  }>;
  const rows: ForecastInsert[] = [];
  EVAL_STATIONS.forEach((station, i) => {
    const daily = list[i]?.daily ?? {};
    const at = ((daily["time"] as string[] | undefined) ?? []).indexOf(target);
    if (at < 0) return;
    for (const model of models) {
      const get = (key: keyof typeof DAILY) => num(daily[`${DAILY[key]}_${model.id}`]?.[at]);
      const row = { tmax: get("tmax"), tmin: get("tmin"), precip: get("precip"), gust: get("gust") };
      // model, ktorý pre bod nič nevrátil (mimo domény), sa neukladá
      if (Object.values(row).every((v) => v == null)) continue;
      rows.push({
        target_date: target,
        station_id: station.id,
        model: model.id,
        tmax: r1(row.tmax),
        tmin: r1(row.tmin),
        precip: r1(row.precip),
        gust: row.gust == null ? null : Math.round(row.gust),
        model_run: null,
      });
    }
  });
  return rows;
}

type AladinStations = {
  run?: string;
  stations?: Array<{
    id: number;
    days: Array<{ date: string; tmax: number; tmin: number; precip: number; gust: number | null }>;
  }>;
};

/** ALADIN 2,3 km v bodoch staníc (scripts/aladin → districts.json, kľúč `stations`). */
async function aladinRows(target: string): Promise<ForecastInsert[]> {
  try {
    const res = await fetch(`${aladinBase()}/districts.json?t=${Date.now()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as AladinStations;
    const known = new Set(EVAL_STATIONS.map((s) => s.id));
    return (json.stations ?? []).flatMap((station) => {
      const day = station.days.find((d) => d.date === target);
      if (!day || !known.has(station.id)) return [];
      return [
        {
          target_date: target,
          station_id: station.id,
          model: ALADIN_MODEL,
          tmax: num(day.tmax),
          tmin: num(day.tmin),
          precip: num(day.precip),
          gust: num(day.gust),
          model_run: json.run ?? null,
        },
      ];
    });
  } catch {
    return [];
  }
}

/**
 * O 23:00 miestneho času uloží predpoveď všetkých modelov na zajtrajšok.
 * Plánovač volá úlohu v dvoch hodinách UTC (zimný a letný čas); mimo 23. hodiny nerobí nič.
 */
export async function snapshotForecasts(
  supabase: SupabaseClient,
  opts: { now?: Date; force?: boolean } = {},
): Promise<Record<string, unknown>> {
  const now = opts.now ?? new Date();
  if (!opts.force && bratislavaHour(now) !== 23) return { reason: "not-scheduled-hour" };
  const target = bratislavaDay(now, 1);
  const [open, aladin] = await Promise.all([openMeteoRows(target), aladinRows(target)]);
  const rows = [...open, ...aladin];
  if (!rows.length) throw new Error("Žiadny model nevrátil predpoveď na zajtrajšok.");
  const { error } = await supabase
    .from("forecast_eval_forecasts")
    .upsert(rows, { onConflict: "target_date,station_id,model" });
  if (error) throw error;
  return {
    target,
    rows: rows.length,
    models: new Set(rows.map((r) => r.model)).size,
    aladin: aladin.length,
    aladinRun: aladin[0]?.model_run ?? null,
  };
}

/** Minimálny počet 10-minútových meraní za deň (zo 144), aby deň platil ako úplný. */
const MIN_SLOTS = 100;

/** Maximum a minimum teploty a najsilnejší náraz z 10-minútovej histórie staníc. */
async function historyValues(supabase: SupabaseClient, target: string) {
  const from = bratislavaMidnight(target).toISOString();
  const to = bratislavaMidnight(bratislavaDay(new Date(`${target}T12:00:00Z`), 1)).toISOString();
  const acc = new Map<number, { temps: number[]; gusts: number[] }>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .from("station_history")
      .select("station_id, temp, gust")
      .in("station_id", EVAL_STATIONS.map((s) => `shmu-${s.id}`))
      .gt("measured_at", from)
      .lte("measured_at", to)
      .order("measured_at")
      .order("station_id")
      .range(offset, offset + 999);
    if (error) throw error;
    for (const row of data ?? []) {
      const id = Number(String(row.station_id).replace("shmu-", ""));
      const cur = acc.get(id) ?? { temps: [], gusts: [] };
      acc.set(id, cur);
      const temp = num(row.temp == null ? null : Number(row.temp));
      const gust = num(row.gust == null ? null : Number(row.gust));
      if (temp != null) cur.temps.push(temp);
      if (gust != null) cur.gusts.push(gust);
    }
    if ((data ?? []).length < 1000) break;
  }
  return acc;
}

/** Oficiálny 24-hodinový úhrn SHMÚ – použije sa len vtedy, keď sa končí presne o polnoci po dni. */
async function officialPrecip(target: string): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  try {
    const { fetchShmuPrecipSums } = await import("@/lib/shmu-precip-sums.server");
    const sums = await fetchShmuPrecipSums(24);
    const end = parseShmuPeriodEnd(sums.label);
    const next = bratislavaDay(new Date(`${target}T12:00:00Z`), 1);
    if (!end || end.day !== next || end.time !== "00:00") return out;
    for (const station of EVAL_STATIONS) {
      let best: { km: number; mm: number } | null = null;
      for (const s of sums.stations) {
        const km = Math.hypot(
          (s.lat - station.lat) * 111,
          (s.lon - station.lon) * 111 * Math.cos((station.lat * Math.PI) / 180),
        );
        if (km <= 2 && (!best || km < best.km)) best = { km, mm: s.mm };
      }
      if (best) out.set(station.id, best.mm);
    }
  } catch {
    // zdroj nedostupný – zrážky za tento deň ostanú nevyhodnotené
  }
  return out;
}

/**
 * Po polnoci doplní k včerajšku skutočné hodnoty staníc. Beží viackrát:
 * krátko po polnoci zachytí 24-hodinový úhrn zrážok, neskôr spresní teploty
 * z minútových denných extrémov. Čo sa nepodarí zistiť, ostane z predošlého behu.
 */
export async function evaluateForecasts(
  supabase: SupabaseClient,
  opts: { now?: Date; force?: boolean } = {},
): Promise<Record<string, unknown>> {
  const now = opts.now ?? new Date();
  if (!opts.force && bratislavaHour(now) > 5) return { reason: "not-scheduled-hour" };
  const target = bratislavaDay(now, -1);

  const [history, precip, extremes, existing] = await Promise.all([
    historyValues(supabase, target),
    officialPrecip(target),
    supabase
      .from("station_daily_extremes")
      .select("station_id, max_temp, min_temp")
      .eq("day", target)
      .in("station_id", EVAL_STATIONS.map((s) => s.id)),
    supabase.from("forecast_eval_observations").select("*").eq("target_date", target),
  ]);
  if (extremes.error) throw extremes.error;
  if (existing.error) throw existing.error;
  const exact = new Map((extremes.data ?? []).map((r) => [Number(r.station_id), r]));
  const before = new Map((existing.data ?? []).map((r) => [Number(r.station_id), r]));

  const rows = EVAL_STATIONS.map((station) => {
    const h = history.get(station.id);
    const full = h && h.temps.length >= MIN_SLOTS;
    const e = exact.get(station.id);
    const old = before.get(station.id);
    const keep = (v: unknown) => num(v == null ? null : Number(v));
    return {
      target_date: target,
      station_id: station.id,
      station_name: station.name,
      tmax: keep(e?.max_temp) ?? keep(old?.tmax) ?? (full ? Math.max(...h.temps) : null),
      tmin: keep(e?.min_temp) ?? keep(old?.tmin) ?? (full ? Math.min(...h.temps) : null),
      precip: precip.get(station.id) ?? keep(old?.precip),
      // stanice merajú nárazy v m/s, modely v km/h
      gust:
        h && h.gusts.length >= MIN_SLOTS
          ? Math.round(Math.max(...h.gusts) * 3.6)
          : keep(old?.gust),
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await supabase
    .from("forecast_eval_observations")
    .upsert(rows, { onConflict: "target_date,station_id" });
  if (error) throw error;
  const have = (key: "tmax" | "precip" | "gust") => rows.filter((r) => r[key] != null).length;
  return { target, stations: rows.length, temp: have("tmax"), precip: have("precip"), gust: have("gust") };
}

const values = (r: Record<string, unknown>): DayValues => {
  const get = (k: string) => num(r[k] == null ? null : Number(r[k]));
  return { tmax: get("tmax"), tmin: get("tmin"), precip: get("precip"), gust: get("gust") };
};

/** Rebríčky modelov za posledných `days` dní – len súhrny, pre administráciu. */
export async function loadForecastEval(days: number): Promise<ForecastEval> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = bratislavaDay(new Date(), -days);
  const page = async (table: "forecast_eval_forecasts" | "forecast_eval_observations") => {
    const out: Record<string, unknown>[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabaseAdmin
        .from(table)
        .select("*")
        .gte("target_date", since)
        .order("target_date")
        .order("station_id")
        .range(offset, offset + 999);
      if (error) throw error;
      out.push(...((data ?? []) as Record<string, unknown>[]));
      if ((data ?? []).length < 1000) break;
    }
    return out;
  };
  const [forecasts, observations] = await Promise.all([
    page("forecast_eval_forecasts"),
    page("forecast_eval_observations"),
  ]);
  const f: ForecastEvalRow[] = forecasts.map((r) => ({
    date: String(r["target_date"]),
    stationId: Number(r["station_id"]),
    model: String(r["model"]),
    ...values(r),
  }));
  const o: ObservationRow[] = observations.map((r) => ({
    date: String(r["target_date"]),
    stationId: Number(r["station_id"]),
    ...values(r),
  }));
  return buildForecastEval(days, f, o);
}
