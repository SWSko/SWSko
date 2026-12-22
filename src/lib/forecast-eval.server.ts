import type { SupabaseClient } from "@supabase/supabase-js";
import { aladinBase } from "@/lib/aladin";
import { openMeteoError } from "@/lib/open-meteo-error";
import { sumPrecipRange, type RangeRainRow } from "@/lib/precip-range";
import {
  ALADIN_MODEL,
  EVAL_MODELS,
  EVAL_MODEL_IDS,
  ICON_EU_MODEL,
  OWN_MODELS,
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

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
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

const OPEN_METEO_MODELS = EVAL_MODELS.filter((m) => !OWN_MODELS.includes(m.id));

/** Jedna požiadavka Open-Meteo: denné hodnoty všetkých modelov v bodoch staníc pre jeden deň. */
export function openMeteoUrl(target: string): string {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${EVAL_STATIONS.map((s) => s.lat).join(",")}` +
    `&longitude=${EVAL_STATIONS.map((s) => s.lon).join(",")}` +
    `&daily=${Object.values(DAILY).join(",")}&models=${OPEN_METEO_MODELS.map((m) => m.id).join(",")}` +
    `&timezone=Europe%2FBratislava&start_date=${target}&end_date=${target}&wind_speed_unit=kmh`
  );
}

async function openMeteoRows(target: string): Promise<ForecastInsert[]> {
  const res = await fetch(openMeteoUrl(target), { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw await openMeteoError("Predpovede modelov sa nepodarilo načítať.", res);
  return parseOpenMeteo((await res.json()) as unknown, target);
}

/** Odpoveď Open-Meteo (pole bodov v poradí EVAL_STATIONS) → riadky na uloženie. */
export function parseOpenMeteo(json: unknown, target: string): ForecastInsert[] {
  const models = OPEN_METEO_MODELS;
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
      const row = {
        tmax: get("tmax"),
        tmin: get("tmin"),
        precip: get("precip"),
        gust: get("gust"),
      };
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

export type AladinStations = {
  run?: string;
  stations?: Array<{
    id: number;
    days: Array<{ date: string; tmax: number; tmin: number; precip: number; gust: number | null }>;
  }>;
};

/** Vlastné modely: posledný beh (`latest`) a archív behov (`archive`, server ho drží 3 dni). */
const OWN_SOURCES = [
  {
    model: ICON_EU_MODEL,
    latest: "icon-eu/districts.json",
    archive: "icon-eu/districts",
    lagHours: 4,
  },
  { model: ALADIN_MODEL, latest: "districts.json", archive: "districts", lagHours: 3 },
] as const;
type OwnSource = (typeof OWN_SOURCES)[number];
/** Koľko dní dozadu sa dopĺňajú chýbajúce predpovede a koľko dní sa drží archív behov. */
const BACKFILL_DAYS = 7;
const ARCHIVE_DAYS = 3;

/** Denné hodnoty vlastného modelu v bodoch staníc (districts.json, kľúč `stations`). */
export function ownRows(json: AladinStations, target: string, model: string): ForecastInsert[] {
  const known = new Set(EVAL_STATIONS.map((s) => s.id));
  return (json.stations ?? []).flatMap((station) => {
    const day = station.days.find((d) => d.date === target);
    if (!day || !known.has(station.id)) return [];
    return [
      {
        target_date: target,
        station_id: station.id,
        model,
        tmax: num(day.tmax),
        tmin: num(day.tmin),
        precip: num(day.precip),
        gust: num(day.gust),
        model_run: json.run ?? null,
      },
    ];
  });
}

async function fetchJson(path: string): Promise<AladinStations | null> {
  try {
    const res = await fetch(`${aladinBase()}/${path}?t=${Date.now()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as AladinStations) : null;
  } catch {
    return null;
  }
}

/** Posledný beh vlastného modelu (o 23:00 na zajtrajšok). */
async function latestOwnRows(src: OwnSource, target: string): Promise<ForecastInsert[]> {
  const json = await fetchJson(src.latest);
  return json ? ownRows(json, target, src.model) : [];
}

const runTime = (run: string) =>
  Date.UTC(+run.slice(0, 4), +run.slice(4, 6) - 1, +run.slice(6, 8), +run.slice(8, 10));

/** Behy v archíve (YYYYMMDDHH), od najnovšieho. */
async function archiveRuns(supabase: SupabaseClient, folder: string): Promise<string[]> {
  const { data, error } = await supabase.storage.from("aladin").list(folder, { limit: 200 });
  if (error) return [];
  return (data ?? [])
    .map((f) => /^(\d{10})\.json$/.exec(f.name)?.[1])
    .filter((r): r is string => !!r)
    .sort()
    .reverse();
}

/**
 * Spätne: beh vlastného modelu, ktorý bol k dispozícii o 23:00 pred dňom `target`
 * (čas behu + `lagHours` na spracovanie), z archívu behov.
 */
async function archivedOwnRows(
  supabase: SupabaseClient,
  src: OwnSource,
  target: string,
): Promise<ForecastInsert[]> {
  const snapshotAt = bratislavaMidnight(target).getTime() - 3_600_000;
  const run = (await archiveRuns(supabase, src.archive)).find(
    (r) => runTime(r) + src.lagHours * 3_600_000 <= snapshotAt,
  );
  if (!run) return [];
  const json = await fetchJson(`${src.archive}/${run}.json`);
  return json ? ownRows(json, target, src.model) : [];
}

/** Zmaže archívne behy staršie ako ARCHIVE_DAYS (uložené predpovede v databáze ostávajú). */
async function pruneArchive(supabase: SupabaseClient, now: Date): Promise<number> {
  const limit = now.getTime() - ARCHIVE_DAYS * 86_400_000;
  let removed = 0;
  for (const src of OWN_SOURCES) {
    const old = (await archiveRuns(supabase, src.archive)).filter((r) => runTime(r) < limit);
    if (!old.length) continue;
    const { error } = await supabase.storage
      .from("aladin")
      .remove(old.map((r) => `${src.archive}/${r}.json`));
    if (!error) removed += old.length;
  }
  return removed;
}

const PREVIOUS = {
  temp: "temperature_2m_previous_day1",
  precip: "precipitation_previous_day1",
  gust: "wind_gusts_10m_previous_day1",
} as const;

/** Open-Meteo Previous Runs: hodnoty každej hodiny dňa z behu spred 24 h (spätné doplnenie). */
export function previousRunsUrl(target: string): string {
  return (
    `https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${EVAL_STATIONS.map((s) => s.lat).join(",")}` +
    `&longitude=${EVAL_STATIONS.map((s) => s.lon).join(",")}` +
    `&hourly=${Object.values(PREVIOUS).join(",")}&models=${OPEN_METEO_MODELS.map((m) => m.id).join(",")}` +
    `&timezone=Europe%2FBratislava&start_date=${target}&end_date=${target}&wind_speed_unit=kmh`
  );
}

/** Hodinové hodnoty z Previous Runs → denné max/min teploty, úhrn a najsilnejší náraz. */
export function parsePreviousRuns(
  json: unknown,
  target: string,
  models: readonly string[],
): ForecastInsert[] {
  const list = (Array.isArray(json) ? json : [json]) as Array<{
    hourly?: Record<string, unknown[]>;
  }>;
  const rows: ForecastInsert[] = [];
  EVAL_STATIONS.forEach((station, i) => {
    const hourly = list[i]?.hourly ?? {};
    const times = (hourly["time"] as string[] | undefined) ?? [];
    const idx = times.map((t, k) => (t.startsWith(target) ? k : -1)).filter((k) => k >= 0);
    for (const model of models) {
      const series = (key: keyof typeof PREVIOUS) =>
        idx
          .map((k) => num(hourly[`${PREVIOUS[key]}_${model}`]?.[k]))
          .filter((v): v is number => v != null);
      const temp = series("temp");
      // neúplný deň (menej ako 20 hodín) sa nepočíta
      if (temp.length < 20) continue;
      const precip = series("precip");
      const gust = series("gust");
      rows.push({
        target_date: target,
        station_id: station.id,
        model,
        tmax: r1(Math.max(...temp)),
        tmin: r1(Math.min(...temp)),
        precip: precip.length >= 20 ? r1(precip.reduce((a, b) => a + b, 0)) : null,
        gust: gust.length >= 20 ? Math.round(Math.max(...gust)) : null,
        model_run: "previous_day1",
      });
    }
  });
  return rows;
}

/** Modely, ktoré už majú pre deň `target` uloženú predpoveď. */
async function modelsWithForecast(supabase: SupabaseClient, target: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("forecast_eval_forecasts")
    .select("model")
    .eq("target_date", target);
  if (error) throw error;
  return new Set((data ?? []).map((r) => String(r.model)));
}

/** Modely Open-Meteo bez uloženej predpovede pre deň `target`. */
export async function missingOpenMeteo(
  supabase: SupabaseClient,
  target: string,
): Promise<string[]> {
  const have = await modelsWithForecast(supabase, target);
  return OPEN_METEO_MODELS.map((m) => m.id).filter((id) => !have.has(id));
}

/**
 * Úloha pre GitHub Actions (server Open-Meteo odmieta kódom 429):
 * `target` = zajtrajšok, ak je 23. hodina (alebo `target`/`force` z workflowu) a predpoveď ešte chýba;
 * `backfill` = minulé dni, ktorým chýbajú modely Open-Meteo (doplnia sa z Previous Runs).
 */
export async function openMeteoPlan(
  supabase: SupabaseClient,
  opts: { now?: Date; force?: boolean; target?: string | null } = {},
): Promise<{
  target: string | null;
  url?: string;
  backfill: Array<{ target: string; url: string }>;
}> {
  const now = opts.now ?? new Date();
  const allowed = [bratislavaDay(now, 0), bratislavaDay(now, 1)];
  let target =
    opts.target && allowed.includes(opts.target) ? opts.target : snapshotTarget(now, opts.force);
  if (target && !opts.force && !(await missingOpenMeteo(supabase, target)).length) target = null;
  const backfill: Array<{ target: string; url: string }> = [];
  for (let d = 1; d <= BACKFILL_DAYS; d++) {
    const day = bratislavaDay(now, -d);
    if (day === target) continue;
    if ((await missingOpenMeteo(supabase, day)).length)
      backfill.push({ target: day, url: previousRunsUrl(day) });
  }
  return { target, ...(target ? { url: openMeteoUrl(target) } : {}), backfill };
}

/** Uloží odpoveď Open-Meteo Previous Runs (stiahnutú cez GitHub Actions) len pre chýbajúce modely. */
export async function storePreviousRuns(
  supabase: SupabaseClient,
  target: string,
  json: unknown,
): Promise<{ target: string; rows: number; models: number }> {
  const missing = await missingOpenMeteo(supabase, target);
  const rows = missing.length ? parsePreviousRuns(json, target, missing) : [];
  if (rows.length) {
    const { error } = await supabase
      .from("forecast_eval_forecasts")
      .upsert(rows, { onConflict: "target_date,station_id,model" });
    if (error) throw error;
  }
  return { target, rows: rows.length, models: new Set(rows.map((r) => r.model)).size };
}

/** Doplní predpovede modelov, ktoré pre deň `target` chýbajú (Open-Meteo Previous Runs + archív behov). */
async function backfillDay(
  supabase: SupabaseClient,
  target: string,
): Promise<Record<string, number>> {
  const have = await modelsWithForecast(supabase, target);
  const rows: ForecastInsert[] = [];
  const missingOpen = OPEN_METEO_MODELS.map((m) => m.id).filter((id) => !have.has(id));
  if (missingOpen.length) {
    try {
      const res = await fetch(previousRunsUrl(target), { signal: AbortSignal.timeout(25_000) });
      if (res.ok)
        rows.push(...parsePreviousRuns((await res.json()) as unknown, target, missingOpen));
    } catch {
      // Open-Meteo nedostupné – skúsi sa pri ďalšom behu
    }
  }
  for (const src of OWN_SOURCES) {
    if (!have.has(src.model)) rows.push(...(await archivedOwnRows(supabase, src, target)));
  }
  if (rows.length) {
    const { error: upsertError } = await supabase
      .from("forecast_eval_forecasts")
      .upsert(rows, { onConflict: "target_date,station_id,model" });
    if (upsertError) throw upsertError;
  }
  const out: Record<string, number> = {};
  for (const r of rows) out[r.model] = (out[r.model] ?? 0) + 1;
  return out;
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
  const target = snapshotTarget(now, opts.force);
  if (!target) return { reason: "not-scheduled-hour" };
  // Open-Meteo serverom často odmietne (429) – ALADIN sa uloží aj tak; modely Open-Meteo
  // dopĺňa aj GitHub Actions (scripts/forecast-eval/snapshot.py → /api/public/forecast-eval/upload).
  const [openResult, ...ownResults] = await Promise.allSettled([
    openMeteoRows(target),
    ...OWN_SOURCES.map((src) => latestOwnRows(src, target)),
  ]);
  const open = openResult.status === "fulfilled" ? openResult.value : [];
  const own = ownResults.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const aladin = own.filter((r) => r.model === ALADIN_MODEL);
  const openError =
    openResult.status === "rejected"
      ? openResult.reason instanceof Error
        ? openResult.reason.message
        : String(openResult.reason)
      : null;
  const rows = [...open, ...own];
  if (!rows.length)
    throw new Error(
      `Žiadny model nevrátil predpoveď na zajtrajšok.${openError ? ` ${openError}` : ""}`,
    );
  const { error } = await supabase
    .from("forecast_eval_forecasts")
    .upsert(rows, { onConflict: "target_date,station_id,model" });
  if (error) throw error;
  return {
    target,
    rows: rows.length,
    models: new Set(rows.map((r) => r.model)).size,
    iconEu: own.filter((r) => r.model === ICON_EU_MODEL).length,
    aladin: aladin.length,
    aladinRun: aladin[0]?.model_run ?? null,
    openMeteo: open.length,
    openMeteoError: openError,
  };
}

/** Zajtrajšok, ak je 23. hodina miestneho času (alebo `force`); inak null. */
export function snapshotTarget(now: Date, force = false): string | null {
  return force || bratislavaHour(now) === 23 ? bratislavaDay(now, 1) : null;
}

/** Uloží odpoveď Open-Meteo stiahnutú mimo servera (GitHub Actions). */
export async function storeOpenMeteo(
  supabase: SupabaseClient,
  target: string,
  json: unknown,
): Promise<{ target: string; rows: number; models: number }> {
  const rows = parseOpenMeteo(json, target);
  if (!rows.length) throw new Error("Odpoveď Open-Meteo neobsahuje žiadne hodnoty.");
  const { error } = await supabase
    .from("forecast_eval_forecasts")
    .upsert(rows, { onConflict: "target_date,station_id,model" });
  if (error) throw error;
  return { target, rows: rows.length, models: new Set(rows.map((r) => r.model)).size };
}

/** Minimálny počet 10-minútových meraní za deň (zo 144), aby deň platil ako úplný. */
const MIN_SLOTS = 100;

/** Maximum a minimum teploty a najsilnejší náraz z 10-minútovej histórie staníc. */
async function historyValues(supabase: SupabaseClient, target: string) {
  const from = bratislavaMidnight(target).toISOString();
  const to = bratislavaMidnight(bratislavaDay(new Date(`${target}T12:00:00Z`), 1)).toISOString();
  const acc = new Map<number, { temps: number[]; gusts: number[] }>();
  const rain: RangeRainRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .from("station_history")
      .select("station_id, station_name, measured_at, temp, gust, rain")
      .in(
        "station_id",
        EVAL_STATIONS.map((s) => `shmu-${s.id}`),
      )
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
      if (row.rain != null) rain.push(row as RangeRainRow);
    }
    if ((data ?? []).length < 1000) break;
  }
  // úhrn zrážok len zo staníc so všetkými 144 desaťminútovkami (dopĺňa ich úloha História staníc z archívu SHMÚ)
  const precip = new Map(
    sumPrecipRange(rain, { from, to }).complete.map((s) => [
      Number(s.id.replace("shmu-", "")),
      s.mm,
    ]),
  );
  return { acc, precip };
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
  const result = await evaluateDay(supabase, bratislavaDay(now, -1));
  // spätne: chýbajúce predpovede za posledné dni (napr. keď večerné uloženie nezbehlo)
  const backfill: Record<string, Record<string, number>> = {};
  for (let d = 1; d <= BACKFILL_DAYS; d++) {
    const day = bratislavaDay(now, -d);
    const filled = await backfillDay(supabase, day);
    if (Object.keys(filled).length) backfill[day] = filled;
    if (d === 1) continue;
    const { count } = await supabase
      .from("forecast_eval_observations")
      .select("station_id", { count: "exact", head: true })
      .eq("target_date", day);
    if (Object.keys(filled).length || !count) await evaluateDay(supabase, day);
  }
  const pruned = await pruneArchive(supabase, now);
  return { ...result, backfill, prunedArchive: pruned };
}

/** Skutočné hodnoty staníc za deň `target` (24 h úhrn SHMÚ len pre včerajšok). */
async function evaluateDay(
  supabase: SupabaseClient,
  target: string,
): Promise<Record<string, unknown>> {
  const [{ acc: history, precip: historyPrecip }, precip, extremes, existing] = await Promise.all([
    historyValues(supabase, target),
    officialPrecip(target),
    supabase
      .from("station_daily_extremes")
      .select("station_id, max_temp, min_temp")
      .eq("day", target)
      .in(
        "station_id",
        EVAL_STATIONS.map((s) => s.id),
      ),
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
      precip: precip.get(station.id) ?? keep(old?.precip) ?? historyPrecip.get(station.id) ?? null,
      // stanice merajú nárazy v m/s, modely v km/h
      gust:
        h && h.gusts.length >= MIN_SLOTS ? Math.round(Math.max(...h.gusts) * 3.6) : keep(old?.gust),
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await supabase
    .from("forecast_eval_observations")
    .upsert(rows, { onConflict: "target_date,station_id" });
  if (error) throw error;
  const have = (key: "tmax" | "precip" | "gust") => rows.filter((r) => r[key] != null).length;
  return {
    target,
    stations: rows.length,
    temp: have("tmax"),
    precip: have("precip"),
    gust: have("gust"),
  };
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
      const query = supabaseAdmin
        .from(table)
        .select("*")
        .gte("target_date", since)
        .order("target_date")
        .order("station_id");
      // poradie musí byť jednoznačné, inak sa na hraniciach stránok riadky zdvoja alebo stratia
      const { data, error } = await (
        table === "forecast_eval_forecasts" ? query.order("model") : query
      ).range(offset, offset + 999);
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
  const f: ForecastEvalRow[] = forecasts
    .filter((r) => EVAL_MODEL_IDS.has(String(r["model"])))
    .map((r) => ({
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
