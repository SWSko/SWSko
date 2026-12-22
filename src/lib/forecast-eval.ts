/**
 * Vyhodnotenie predpovedí modelov voči meraniam staníc SHMÚ (administrácia).
 * Modul je bezpečný pre prehliadač – pravidlá bodovania sú na jednom mieste.
 */
import stations from "./forecast-eval-stations.json";

export type EvalStation = { id: number; name: string; lat: number; lon: number };
export const EVAL_STATIONS: EvalStation[] = stations;

export const ALADIN_MODEL = "aladin";
export const ICON_EU_MODEL = "icon_eu";
/** Modely z vlastného spracovania (scripts/aladin, scripts/icon); ostatné sú z Open-Meteo. */
export const OWN_MODELS: readonly string[] = [ICON_EU_MODEL, ALADIN_MODEL];

/** Modely z Open-Meteo v bode stanice; ICON-EU a ALADIN pochádzajú z vlastného spracovania. */
export const EVAL_MODELS = [
  { id: ICON_EU_MODEL, label: "ICON-EU 6,5 km (DWD)" },
  { id: ALADIN_MODEL, label: "ALADIN 2,3 km (ČHMÚ)" },
  { id: "icon_seamless", label: "ICON (DWD)" },
  { id: "ecmwf_ifs025", label: "ECMWF IFS" },
  { id: "meteofrance_arpege_europe", label: "ARPEGE" },
  { id: "knmi_harmonie_arome_europe", label: "HARMONIE" },
  { id: "ukmo_seamless", label: "UKMO" },
  { id: "gfs_seamless", label: "GFS" },
] as const;

/** Vyhodnocované modely; staršie uložené riadky iných modelov (napr. ICON-D2) sa ignorujú. */
export const EVAL_MODEL_IDS: ReadonlySet<string> = new Set(EVAL_MODELS.map((m) => m.id));

/** „Priemer SWS“ je priemer všetkých modelov – dopočíta sa z uložených predpovedí, preto platí aj pre minulé dni. */
export const MEAN_MODEL = "priemer";
/** Koľko modelov musí mať hodnotu, aby sa z nich počítal priemer. */
const MEAN_MIN_MODELS = 3;

export function modelLabel(id: string): string {
  if (id === MEAN_MODEL) return "Priemer SWS";
  return EVAL_MODELS.find((m) => m.id === id)?.label ?? id;
}

/** Deň so zrážkami: úhrn aspoň 0,5 mm. */
export const WET_MM = 0.5;

export type DayValues = {
  tmax: number | null;
  tmin: number | null;
  /** mm */
  precip: number | null;
  /** km/h */
  gust: number | null;
};

export type EvalPair = { forecast: DayValues; observed: DayValues };

export type ModelSummary = {
  model: string;
  /** počet dvojíc stanica–deň, v ktorých sa dalo porovnať aspoň niečo */
  cases: number;
  /** priemerná absolútna chyba */
  tmaxMae: number | null;
  tminMae: number | null;
  /** priemerná odchýlka (plus = model predpovedá teplejšie) */
  tmaxBias: number | null;
  tminBias: number | null;
  gustMae: number | null;
  precipMae: number | null;
  /** podiel dní, keď model trafil „prší / neprší“ (0–100) */
  precipHit: number | null;
  /** Heidkeho skóre „prší / neprší“ (1 = dokonalé, 0 = ako náhoda); null, ak sa nedá určiť */
  precipHss: number | null;
  /** priemerná chyba úhrnu v dňoch, keď pršalo alebo model dážď predpovedal */
  precipWetMae: number | null;
  /** počty dvojíc: trafený dážď, planý poplach, zmeškaný dážď, trafené sucho */
  rain: { hit: number; falseAlarm: number; missed: number; dry: number };
  /** body jednotlivých zložiek 0–100 (null = nedá sa porovnať) */
  parts: ScoreParts;
  /** celková známka 0–100 zo zložiek spoločných pre všetky modely v rebríčku */
  score: number | null;
};

export type ScoreParts = { temp: number | null; precip: number | null; wind: number | null };

/** Vietor sa nehodnotí – náraz meria len zlomok staníc (váha 0). */
const WEIGHTS: Record<keyof ScoreParts, number> = { temp: 0.6, precip: 0.4, wind: 0 };

const mean = (list: number[]) =>
  list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
/** Medián zoradeného zoznamu. */
const median = (sorted: number[]) => {
  if (!sorted.length) return null;
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const round = (v: number | null, digits = 1) =>
  v == null ? null : Math.round(v * 10 ** digits) / 10 ** digits;

/**
 * Heidkeho skóre z tabuľky „prší / neprší“: a = trafený dážď, b = falošný poplach,
 * c = nepredpovedaný dážď, d = trafené sucho. Null, keď je menovateľ nulový
 * (napr. všade sucho a model to trafil).
 */
export function heidke(a: number, b: number, c: number, d: number): number | null {
  const den = (a + c) * (c + d) + (a + b) * (b + d);
  return den ? (2 * (a * d - b * c)) / den : null;
}

/**
 * Body zložiek 0–100.
 * Teplota: 100 pri nulovej chybe, 0 pri priemernej chybe 4 °C.
 * Zrážky: polovica „prší / neprší“ (Heidkeho skóre × 100, ak sa nedá určiť, podiel trafených dní)
 *   a polovica úhrn (100 − 10 × chyba v mm v daždivých dňoch; bez daždivých dní 100).
 * Vietor: 100 pri nulovej chybe, 0 pri chybe nárazu 25 km/h.
 */
export function scoreParts(m: {
  tempMae: number | null;
  precipHit: number | null;
  precipHss: number | null;
  precipWetMae: number | null;
  gustMae: number | null;
}): ScoreParts {
  const categorical = m.precipHss != null ? clamp(100 * m.precipHss) : m.precipHit;
  return {
    temp: m.tempMae == null ? null : clamp(100 - 25 * m.tempMae),
    precip:
      categorical == null
        ? null
        : 0.5 * clamp(categorical) +
          0.5 * (m.precipWetMae == null ? 100 : clamp(100 - 10 * m.precipWetMae)),
    wind: m.gustMae == null ? null : clamp(100 - 4 * m.gustMae),
  };
}

/** Celková známka: teplota 60 %, zrážky 40 % – len zo zložiek v `use`. */
export function overallScore(
  parts: ScoreParts,
  use: Array<keyof ScoreParts> = ["temp", "precip"],
): number | null {
  const items = use.flatMap((k) => (parts[k] == null ? [] : [[WEIGHTS[k], parts[k]] as const]));
  const weight = items.reduce((a, [w]) => a + w, 0);
  if (!weight) return null;
  return Math.round(items.reduce((a, [w, v]) => a + w * v, 0) / weight);
}

export function summarize(model: string, pairs: EvalPair[]): ModelSummary {
  const diffs = (key: keyof DayValues) =>
    pairs.flatMap((p) => {
      const f = p.forecast[key];
      const o = p.observed[key];
      return f == null || o == null ? [] : [f - o];
    });
  const abs = (list: number[]) => mean(list.map(Math.abs));
  const tmax = diffs("tmax");
  const tmin = diffs("tmin");
  const gust = diffs("gust");
  const precip = diffs("precip");
  const table = { a: 0, b: 0, c: 0, d: 0 };
  const wetErrors: number[] = [];
  for (const p of pairs) {
    const f = p.forecast.precip;
    const o = p.observed.precip;
    if (f == null || o == null) continue;
    const fw = f >= WET_MM;
    const ow = o >= WET_MM;
    table[fw ? (ow ? "a" : "b") : ow ? "c" : "d"]++;
    if (fw || ow) wetErrors.push(Math.abs(f - o));
  }
  const precipCases = table.a + table.b + table.c + table.d;
  const cases = pairs.filter((p) =>
    (["tmax", "tmin", "precip"] as const).some(
      (k) => p.forecast[k] != null && p.observed[k] != null,
    ),
  ).length;
  const tempMae = abs([...tmax, ...tmin]);
  const precipHit = precipCases ? (100 * (table.a + table.d)) / precipCases : null;
  const precipHss = precipCases ? heidke(table.a, table.b, table.c, table.d) : null;
  const precipWetMae = mean(wetErrors);
  const gustMae = abs(gust);
  const parts = scoreParts({ tempMae, precipHit, precipHss, precipWetMae, gustMae });
  return {
    model,
    cases,
    tmaxMae: round(abs(tmax)),
    tminMae: round(abs(tmin)),
    tmaxBias: round(mean(tmax)),
    tminBias: round(mean(tmin)),
    gustMae: round(gustMae, 0),
    precipMae: round(abs(precip)),
    precipHit: round(precipHit, 0),
    precipHss: round(precipHss, 2),
    precipWetMae: round(precipWetMae),
    rain: { hit: table.a, falseAlarm: table.b, missed: table.c, dry: table.d },
    parts,
    score: overallScore(parts),
  };
}

/**
 * Prepočíta známky len zo zložiek, ktoré majú všetky modely v rebríčku –
 * model bez dát o vetre či zrážkach tak nezíska výhodu ani nevýhodu.
 */
export function scoreCommon(list: ModelSummary[]): ModelSummary[] {
  const use = (Object.keys(WEIGHTS) as Array<keyof ScoreParts>).filter(
    (k) => WEIGHTS[k] > 0 && list.every((m) => m.parts[k] != null),
  );
  return list.map((m) => ({ ...m, score: overallScore(m.parts, use) }));
}

/** Zoradí modely od najpresnejšieho; modely bez známky idú na koniec. */
export function rankModels(list: ModelSummary[]): ModelSummary[] {
  return [...list].sort(
    (a, b) => (b.score ?? -1) - (a.score ?? -1) || a.model.localeCompare(b.model),
  );
}

export type ForecastEvalRow = { date: string; stationId: number; model: string } & DayValues;
export type ObservationRow = { date: string; stationId: number } & DayValues;

export type DetailKey = keyof DayValues;
/** Vyhodnocované veličiny (vietor nie – náraz meria len zlomok staníc). */
export const DETAIL_KEYS: readonly DetailKey[] = ["tmax", "tmin", "precip"];

export type DayDetail = {
  date: string;
  /** najpresnejší model dňa v každej veličine – len z modelov s najväčším počtom porovnaní */
  winners: Record<DetailKey, { model: string; mae: number; cases: number } | null>;
  /** najväčší omyl dňa v každej veličine */
  misses: Record<
    DetailKey,
    { model: string; stationId: number; name: string; forecast: number; observed: number } | null
  >;
  stations: Array<{
    stationId: number;
    name: string;
    observed: DayValues;
    models: Array<{ model: string; forecast: DayValues }>;
  }>;
};

/** Prvý deň, od ktorého majú predpoveď všetky modely prítomné v dátach (spoločný štart). */
export function commonStart(forecasts: Array<{ date: string; model: string }>): string | null {
  const first = new Map<string, string>();
  for (const f of forecasts) {
    const cur = first.get(f.model);
    if (!cur || f.date < cur) first.set(f.model, f.date);
  }
  return [...first.values()].sort().at(-1) ?? null;
}

/** Podrobné vyhodnotenie jedného dňa: stanica po stanici, víťazi a najväčšie omyly. */
export function buildDayDetail(
  date: string,
  forecasts: ForecastEvalRow[],
  observations: ObservationRow[],
): DayDetail {
  const observed = new Map(
    observations.filter((o) => o.date === date).map((o) => [o.stationId, o]),
  );
  const rows = forecasts.filter((f) => f.date === date && observed.has(f.stationId));
  const order = new Map<string, number>(EVAL_MODELS.map((m, i) => [m.id, i]));
  const pick = (v: DayValues): DayValues => ({
    tmax: v.tmax,
    tmin: v.tmin,
    precip: v.precip,
    gust: v.gust,
  });
  const stations = EVAL_STATIONS.flatMap((s) => {
    const o = observed.get(s.id);
    const models = rows
      .filter((f) => f.stationId === s.id)
      .sort((a, b) => (order.get(a.model) ?? 99) - (order.get(b.model) ?? 99))
      .map((f) => ({ model: f.model, forecast: pick(f) }));
    return o && models.length ? [{ stationId: s.id, name: s.name, observed: pick(o), models }] : [];
  });
  const winners = {} as DayDetail["winners"];
  const misses = {} as DayDetail["misses"];
  for (const key of DETAIL_KEYS) {
    const errors = new Map<string, number[]>();
    let worst: DayDetail["misses"][DetailKey] = null;
    let worstDiff = -1;
    for (const st of stations) {
      const o = st.observed[key];
      if (o == null) continue;
      for (const m of st.models) {
        const f = m.forecast[key];
        if (f == null) continue;
        const diff = Math.abs(f - o);
        errors.set(m.model, [...(errors.get(m.model) ?? []), diff]);
        if (diff > worstDiff) {
          worstDiff = diff;
          worst = {
            model: m.model,
            stationId: st.stationId,
            name: st.name,
            forecast: f,
            observed: o,
          };
        }
      }
    }
    const most = Math.max(0, ...[...errors.values()].map((e) => e.length));
    const best = [...errors]
      .filter(([, e]) => e.length === most)
      .map(([model, e]) => ({ model, mae: mean(e) ?? 0, cases: e.length }))
      .sort((a, b) => a.mae - b.mae || a.model.localeCompare(b.model))[0];
    winners[key] = best ? { ...best, mae: round(best.mae, key === "gust" ? 0 : 1) ?? 0 } : null;
    misses[key] = worstDiff > 0 ? worst : null;
  }
  return { date, winners, misses, stations };
}

/**
 * Predpoveď „priemer modelov“ pre každú stanicu a deň. Teplota a vietor sú priemer, zrážky medián –
 * priemer by zo zrážok jediného modelu spravil slabý dážď všade.
 */
export function meanForecasts(forecasts: ForecastEvalRow[]): ForecastEvalRow[] {
  const groups = new Map<string, ForecastEvalRow[]>();
  for (const f of forecasts) {
    const key = `${f.date}|${f.stationId}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups.values()].flatMap((rows) => {
    const values = (key: keyof DayValues) =>
      rows.flatMap((r) => (r[key] == null ? [] : [r[key]])).sort((a, b) => a - b);
    const combine = (key: keyof DayValues, how: (list: number[]) => number | null, digits = 1) => {
      const list = values(key);
      return list.length < MEAN_MIN_MODELS ? null : round(how(list), digits);
    };
    const row = {
      tmax: combine("tmax", mean),
      tmin: combine("tmin", mean),
      precip: combine("precip", median),
      gust: combine("gust", mean, 0),
    };
    if (Object.values(row).every((v) => v == null)) return [];
    return [{ date: rows[0]!.date, stationId: rows[0]!.stationId, model: MEAN_MODEL, ...row }];
  });
}

/** Horné hranice chyby pre graf „ako často sa model trafí“; posledná skupina je všetko nad ne. */
export const ERROR_LIMITS = { temp: [1, 2, 3], precip: [1, 2, 5] } as const;

/** Počty chýb v štyroch skupinách; zrážky len v dňoch, keď pršalo alebo model dážď predpovedal. */
export type ErrorCounts = { model: string; tmax: number[]; tmin: number[]; precip: number[] };

export function errorCounts(model: string, pairs: EvalPair[]): ErrorCounts {
  const out: ErrorCounts = {
    model,
    tmax: [0, 0, 0, 0],
    tmin: [0, 0, 0, 0],
    precip: [0, 0, 0, 0],
  };
  for (const { forecast, observed } of pairs) {
    for (const key of ["tmax", "tmin", "precip"] as const) {
      const f = forecast[key];
      const o = observed[key];
      if (f == null || o == null) continue;
      if (key === "precip" && f < WET_MM && o < WET_MM) continue;
      const error = round(Math.abs(f - o))!;
      const at = ERROR_LIMITS[key === "precip" ? "precip" : "temp"].findIndex((l) => error <= l);
      out[key][at < 0 ? 3 : at]!++;
    }
  }
  return out;
}

/** Skupiny počasia podľa nameraných hodnôt; teplotné sa neprekrývajú, sucho a dážď sú zvlášť. */
export const WEATHER_GROUPS: ReadonlyArray<{
  id: string;
  label: string;
  match: (o: DayValues) => boolean;
}> = [
  { id: "ice", label: "Celodenný mráz", match: (o) => o.tmax != null && o.tmax < 0 },
  {
    id: "frost",
    label: "Ranný mráz",
    match: (o) => o.tmin != null && o.tmax != null && o.tmin < 0 && o.tmax >= 0,
  },
  {
    id: "mild",
    label: "Bez mrazu, do 30 °C",
    match: (o) => o.tmin != null && o.tmax != null && o.tmin >= 0 && o.tmax < 30,
  },
  { id: "hot", label: "Horúčava od 30 °C", match: (o) => o.tmax != null && o.tmax >= 30 },
  { id: "dry", label: "Suchý deň", match: (o) => o.precip != null && o.precip < WET_MM },
  { id: "wet", label: "Daždivý deň", match: (o) => o.precip != null && o.precip >= WET_MM },
];

export type WeatherErrors = {
  id: string;
  label: string;
  /** počet rôznych dní, v ktorých také počasie na niektorej stanici bolo */
  days: number;
  /** priemerná chyba teploty (maximum a minimum spolu) */
  models: Array<{ model: string; mae: number | null }>;
};

export const SERIES_KEYS = ["tmax", "tmin", "precip"] as const;
export type SeriesKey = (typeof SERIES_KEYS)[number];
export type SeriesValues = Record<SeriesKey, Array<number | null>>;
/** Predpovede a merania po staniciach; hodnoty idú v poradí `dates` (od najstaršieho dňa). */
export type EvalSeries = {
  dates: string[];
  stations: Array<{
    stationId: number;
    name: string;
    observed: SeriesValues;
    models: Record<string, SeriesValues>;
  }>;
};

function buildSeries(
  dates: string[],
  forecasts: ForecastEvalRow[],
  observed: Map<string, ObservationRow>,
): EvalSeries {
  const index = new Map(dates.map((d, i) => [d, i]));
  const empty = (): SeriesValues => ({
    tmax: dates.map(() => null),
    tmin: dates.map(() => null),
    precip: dates.map(() => null),
  });
  const perStation = new Map<number, Record<string, SeriesValues>>();
  for (const f of forecasts) {
    const i = index.get(f.date);
    if (i == null) continue;
    const models = perStation.get(f.stationId) ?? {};
    perStation.set(f.stationId, models);
    const target = (models[f.model] ??= empty());
    for (const key of SERIES_KEYS) target[key][i] = f[key];
  }
  return {
    dates,
    stations: EVAL_STATIONS.flatMap((s) => {
      const models = perStation.get(s.id);
      if (!models) return [];
      const own = empty();
      dates.forEach((d, i) => {
        const o = observed.get(`${d}|${s.id}`);
        if (o) for (const key of SERIES_KEYS) own[key][i] = o[key];
      });
      return [{ stationId: s.id, name: s.name, observed: own, models }];
    }),
  };
}

function buildWeather(
  forecasts: ForecastEvalRow[],
  observed: Map<string, ObservationRow>,
): WeatherErrors[] {
  return WEATHER_GROUPS.flatMap(({ id, label, match }) => {
    const days = new Set<string>();
    const errors = new Map<string, number[]>();
    for (const f of forecasts) {
      const o = observed.get(`${f.date}|${f.stationId}`);
      if (!o || !match(o)) continue;
      for (const key of ["tmax", "tmin"] as const) {
        const a = f[key];
        const b = o[key];
        if (a == null || b == null) continue;
        days.add(f.date);
        const list = errors.get(f.model) ?? [];
        errors.set(f.model, list);
        list.push(Math.abs(a - b));
      }
    }
    if (!days.size) return [];
    const models = [...errors].map(([model, list]) => ({ model, mae: round(mean(list)) }));
    return [{ id, label, days: days.size, models }];
  });
}

export type ForecastEval = {
  days: number;
  /** prvý deň, od ktorého sa porovnáva – odvtedy majú predpoveď všetky modely */
  since: string | null;
  /** podrobnosti posledného vyhodnoteného dňa */
  detail: DayDetail | null;
  /** dni, ktoré majú predpoveď aj merania */
  evaluatedDays: number;
  /** dni s uloženou predpoveďou, ktoré ešte čakajú na merania */
  pendingDays: string[];
  overall: ModelSummary[];
  byDay: Array<{ date: string; models: ModelSummary[] }>;
  byStation: Array<{ stationId: number; name: string; models: ModelSummary[] }>;
  /** rozdelenie veľkosti chýb podľa modelu */
  errors: ErrorCounts[];
  /** chyba teploty podľa počasia */
  weather: WeatherErrors[];
  series: EvalSeries;
};

/** Spojí uložené predpovede s meraniami a zostaví rebríčky. */
export function buildForecastEval(
  days: number,
  allForecasts: ForecastEvalRow[],
  observations: ObservationRow[],
): ForecastEval {
  // rovnaká štartovacia čiara: dni, keď ešte niektorý model chýbal, sa nepočítajú nikomu
  const since = commonStart(allForecasts);
  const stored = since ? allForecasts.filter((f) => f.date >= since) : allForecasts;
  const forecasts = [...stored, ...meanForecasts(stored)];
  const observed = new Map(observations.map((o) => [`${o.date}|${o.stationId}`, o]));
  const all = new Map<string, EvalPair[]>();
  const perDay = new Map<string, Map<string, EvalPair[]>>();
  const perStation = new Map<number, Map<string, EvalPair[]>>();
  const forecastDays = new Set<string>();
  const push = <K>(map: Map<K, Map<string, EvalPair[]>>, key: K, model: string, pair: EvalPair) => {
    const inner = map.get(key) ?? new Map<string, EvalPair[]>();
    map.set(key, inner);
    inner.set(model, [...(inner.get(model) ?? []), pair]);
  };
  for (const f of forecasts) {
    forecastDays.add(f.date);
    const o = observed.get(`${f.date}|${f.stationId}`);
    if (!o) continue;
    const pair: EvalPair = { forecast: f, observed: o };
    all.set(f.model, [...(all.get(f.model) ?? []), pair]);
    push(perDay, f.date, f.model, pair);
    push(perStation, f.stationId, f.model, pair);
  }
  const ranked = (map: Map<string, EvalPair[]>) =>
    rankModels(
      scoreCommon(
        [...map].map(([model, pairs]) => summarize(model, pairs)).filter((s) => s.cases > 0),
      ),
    );
  const byDay = [...perDay]
    .map(([date, models]) => ({ date, models: ranked(models) }))
    .filter((d) => d.models.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const done = new Set(byDay.map((d) => d.date));
  const last = byDay[0]?.date;
  return {
    days,
    since,
    detail: last ? buildDayDetail(last, forecasts, observations) : null,
    evaluatedDays: byDay.length,
    pendingDays: [...forecastDays].filter((d) => !done.has(d)).sort(),
    overall: ranked(all),
    byDay,
    byStation: EVAL_STATIONS.flatMap((s) => {
      const models = perStation.get(s.id);
      const list = models ? ranked(models) : [];
      return list.length ? [{ stationId: s.id, name: s.name, models: list }] : [];
    }),
    errors: [...all].map(([model, pairs]) => errorCounts(model, pairs)),
    weather: buildWeather(forecasts, observed),
    series: buildSeries([...done].sort(), forecasts, observed),
  };
}

/** Miestny dátum v Bratislave posunutý o `offsetDays`. */
export function bratislavaDay(now: Date, offsetDays = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(Date.parse(`${today}T12:00:00Z`) + offsetDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function bratislavaHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Bratislava",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
}

/** Okamih miestnej polnoci (začiatok dňa) v Bratislave. */
export function bratislavaMidnight(isoDay: string): Date {
  for (const offset of [1, 2]) {
    const at = new Date(Date.parse(`${isoDay}T00:00:00Z`) - offset * 3_600_000);
    if (bratislavaDay(at) === isoDay && bratislavaHour(at) === 0) return at;
  }
  return new Date(Date.parse(`${isoDay}T00:00:00Z`) - 3_600_000);
}

/**
 * Koniec obdobia z popisu SHMÚ („… za 24 hod. k dátumu a času 13.12.2026 11:00“)
 * ako miestny deň a hodina; null, ak popis nemá očakávaný tvar.
 */
export function parseShmuPeriodEnd(label: string | null): { day: string; time: string } | null {
  const m = label?.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  return {
    day: `${y}-${mo!.padStart(2, "0")}-${d!.padStart(2, "0")}`,
    time: `${h!.padStart(2, "0")}:${mi}`,
  };
}
