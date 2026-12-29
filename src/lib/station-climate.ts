/**
 * Ročné štatistiky staníc SHMÚ: čistenie denných klimatologických údajov (opendata.shmu.sk),
 * mesačné hodnoty a porovnanie dvoch radov (rok s minulým rokom alebo dve stanice).
 */

export type ClimateDay = {
  /** YYYY-MM-DD */
  day: string;
  tmax: number | null;
  tmin: number | null;
  tavg: number | null;
  /** mm; 0 = bez zrážok, null = nemerané */
  precip: number | null;
  /** hodiny slnečného svitu */
  sun: number | null;
  /** výška snehovej pokrývky [cm]; null = bez súvislej pokrývky alebo nemerané */
  snow: number | null;
};
export type ClimateRow = ClimateDay & { station_id: number };
export type ClimateMetric = "tmax" | "tmin" | "tavg" | "precip" | "sun";

/* ---------------------------------------------------------------- čistenie súboru SHMÚ */

type Raw = Record<string, unknown> & { ind_kli: number; datum: string };
type Coord = { id: number; lat: number; lon: number };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const temp = (v: unknown): number | null => {
  const n = num(v);
  return n != null && n >= -45 && n <= 50 ? n : null;
};
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Prázdne pole znamená 0; toľko dní s jasným nesúladom so susedmi za mesiac už znamená výpadok. */
const GAP_DAYS = { zra_uhrn: 2, sln_svit: 3 };

/**
 * Mesačný súbor SHMÚ → riadky tabuľky. Zrážky a slnko sú v dňoch s nulou prázdne, rovnako ako pri
 * výpadku; výpadok spoznáme podľa toho, že všetky štyri najbližšie stanice namerali výraznú hodnotu.
 */
export function parseClimateMonth(raw: Raw[], stations: Coord[]): ClimateRow[] {
  const coords = new Map(stations.map((s) => [s.id, s]));
  const rows = raw.filter((r) => coords.has(r.ind_kli) && /^\d{4}-\d{2}-\d{2}/.test(r.datum));
  const ids = [...new Set(rows.map((r) => r.ind_kli))];
  const byKey = new Map(rows.map((r) => [`${r.ind_kli}|${r.datum.slice(0, 10)}`, r]));
  const near = new Map(
    ids.map((id) => {
      const a = coords.get(id)!;
      const dist = (b: Coord) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * 0.66);
      return [
        id,
        ids
          .filter((x) => x !== id)
          .sort((x, y) => dist(coords.get(x)!) - dist(coords.get(y)!))
          .slice(0, 4),
      ];
    }),
  );

  /** Stanice, ktorým v tomto mesiaci prázdne pole nemožno brať ako nulu. */
  const unreliable = (key: keyof typeof GAP_DAYS, high: number): Set<number> => {
    const bad = new Set<number>();
    for (const id of ids) {
      const mine = rows.filter((r) => r.ind_kli === id);
      const gaps = mine.filter(
        (r) =>
          num(r[key]) == null &&
          near.get(id)!.length === 4 &&
          near
            .get(id)!
            .every((x) => (num(byKey.get(`${x}|${r.datum.slice(0, 10)}`)?.[key]) ?? 0) >= high),
      );
      if (gaps.length >= GAP_DAYS[key]) bad.add(id);
    }
    return bad;
  };
  const badRain = unreliable("zra_uhrn", 3);
  const badSun = unreliable("sln_svit", 5);
  const hasSun = new Set(rows.filter((r) => (num(r["sln_svit"]) ?? 0) > 0).map((r) => r.ind_kli));

  return rows.map((r) => {
    const rain = num(r["zra_uhrn"]);
    const sun = num(r["sln_svit"]);
    const snow = num(r["sneh_pokr"]);
    const [t7, t14, t21] = [temp(r["t7"]), temp(r["t14"]), temp(r["t21"])];
    return {
      station_id: r.ind_kli,
      day: r.datum.slice(0, 10),
      tmax: temp(r["t_max"]),
      tmin: temp(r["t_min"]),
      // klimatologický denný priemer: 7 h, 14 h a dvakrát 21 h
      tavg: t7 == null || t14 == null || t21 == null ? null : round1((t7 + t14 + 2 * t21) / 4),
      // −1 = nemerateľné množstvo
      precip: rain == null ? (badRain.has(r.ind_kli) ? null : 0) : Math.max(rain, 0),
      // −1 = stanica slnečný svit nemeria
      sun:
        sun == null
          ? hasSun.has(r.ind_kli) && !badSun.has(r.ind_kli)
            ? 0
            : null
          : sun < 0
            ? null
            : sun,
      // −1, 995 a 999 sú kódy (bez snehu, nesúvislá pokrývka, poprašok)
      snow: snow != null && snow > 0 && snow < 990 ? Math.round(snow) : null,
    };
  });
}

/** Mesiace z výpisu priečinka SHMÚ s časom poslednej zmeny (mesiac sa po vydaní môže opraviť). */
export function parseClimateIndex(html: string): Map<string, string> {
  const text = html.replace(/<[^>]*>/g, " ");
  return new Map(
    [...text.matchAll(/(20\d{2}-(?:0[1-9]|1[0-2]))\/\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2})/g)].map(
      (m) => [m[1]!, m[2]!],
    ),
  );
}

/* ---------------------------------------------------------------- výpočty */

const values = (days: ClimateDay[], key: ClimateMetric): number[] =>
  days.map((d) => d[key]).filter((v): v is number => v != null);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const isTotal = (key: ClimateMetric) => key === "precip" || key === "sun";

/** Súčet (zrážky, slnko) alebo priemer (teploty). */
export function aggregate(days: ClimateDay[], key: ClimateMetric): number | null {
  const v = values(days, key);
  if (!v.length) return null;
  return isTotal(key) ? sum(v) : sum(v) / v.length;
}

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Hodnota mesiaca (1–12) len keď je v ňom aspoň 80 % dní, ktoré už uplynuli do `last`. */
export function monthValues(
  days: ClimateDay[],
  year: number,
  key: ClimateMetric,
  last: string,
): Array<number | null> {
  return Array.from({ length: 12 }, (_, i) => {
    const prefix = `${year}-${String(i + 1).padStart(2, "0")}`;
    if (last < `${prefix}-01`) return null;
    const total = daysInMonth(year, i + 1);
    const expected = last.slice(0, 7) === prefix ? Number(last.slice(8)) : total;
    const list = days.filter((d) => d.day.startsWith(prefix) && d[key] != null);
    return list.length >= expected * 0.8 ? aggregate(list, key) : null;
  });
}

export type Pair = {
  /** posledný spoločný deň „MM-DD“, po ktorý sa oba rady porovnávajú */
  until: string;
  a: ClimateDay[];
  b: ClimateDay[];
};

/** Väčšia medzera v spoločných dňoch porovnanie ukončí, aby sa neporovnávali útržky. */
const MAX_GAP = 7;
const dayNumber = (md: string) =>
  Math.round(Date.parse(`2024-${md}T00:00:00Z`) / 86_400_000) - 19_723;

/** Dni, ktoré v danej veličine majú oba rady (podľa dňa v roku), od začiatku roka bez väčšej medzery. */
export function pairDays(a: ClimateDay[], b: ClimateDay[], key: ClimateMetric): Pair | null {
  const byDay = new Map(b.filter((d) => d[key] != null).map((d) => [d.day.slice(5), d]));
  const both = a
    .filter((d) => d[key] != null && byDay.has(d.day.slice(5)))
    .sort((x, y) => (x.day < y.day ? -1 : 1));
  const out: ClimateDay[] = [];
  let before = -1;
  for (const d of both) {
    const n = dayNumber(d.day.slice(5));
    if (n - before > MAX_GAP) break;
    out.push(d);
    before = n;
  }
  if (!out.length) return null;
  return {
    until: out[out.length - 1]!.day.slice(5),
    a: out,
    b: out.map((d) => byDay.get(d.day.slice(5))!),
  };
}

export type Comparison = { until: string; a: number; b: number };

export function compare(
  a: ClimateDay[],
  b: ClimateDay[],
  key: ClimateMetric,
  value: (days: ClimateDay[]) => number | null = (d) => aggregate(d, key),
): Comparison | null {
  const pair = pairDays(a, b, key);
  if (!pair) return null;
  const [x, y] = [value(pair.a), value(pair.b)];
  return x == null || y == null ? null : { until: pair.until, a: x, b: y };
}

export type DayCount = {
  id: string;
  label: string;
  hint: string;
  key: ClimateMetric;
  test: (d: ClimateDay) => boolean;
};

export const DAY_COUNTS: DayCount[] = [
  {
    id: "summer",
    label: "Letné dni",
    hint: "maximum 25 °C a viac",
    key: "tmax",
    test: (d) => d.tmax! >= 25,
  },
  {
    id: "tropical",
    label: "Tropické dni",
    hint: "maximum 30 °C a viac",
    key: "tmax",
    test: (d) => d.tmax! >= 30,
  },
  {
    id: "night",
    label: "Tropické noci",
    hint: "minimum 20 °C a viac",
    key: "tmin",
    test: (d) => d.tmin! >= 20,
  },
  {
    id: "frost",
    label: "Mrazové dni",
    hint: "minimum pod 0 °C",
    key: "tmin",
    test: (d) => d.tmin! < 0,
  },
  {
    id: "ice",
    label: "Ľadové dni",
    hint: "celý deň pod 0 °C",
    key: "tmax",
    test: (d) => d.tmax! < 0,
  },
  {
    id: "rain",
    label: "Dni so zrážkami",
    hint: "aspoň 1 mm",
    key: "precip",
    test: (d) => d.precip! >= 1,
  },
];

export const countDays = (days: ClimateDay[], c: DayCount) =>
  days.filter((d) => d[c.key] != null && c.test(d)).length;

/** Deň s najvyššou alebo najnižšou hodnotou. */
export function extremeDay(
  days: ClimateDay[],
  key: ClimateMetric | "snow",
  lowest = false,
): { day: string; value: number } | null {
  let best: { day: string; value: number } | null = null;
  for (const d of days) {
    const v = d[key];
    if (v != null && (!best || (lowest ? v < best.value : v > best.value)))
      best = { day: d.day, value: v };
  }
  return best;
}

/** Najdlhšie súvislé obdobie, v ktorom ani v jeden deň nespadol aspoň 1 mm. */
export function longestDry(days: ClimateDay[]): { from: string; to: string; days: number } | null {
  let best: { from: string; to: string; days: number } | null = null;
  let run: { from: string; to: string; days: number } | null = null;
  let previous = 0;
  for (const d of [...days].sort((x, y) => (x.day < y.day ? -1 : 1))) {
    const t = Date.parse(`${d.day}T00:00:00Z`);
    const dry = d.precip != null && d.precip < 1;
    if (!dry) run = null;
    else if (run && t - previous === 86_400_000)
      run = { from: run.from, to: d.day, days: run.days + 1 };
    else run = { from: d.day, to: d.day, days: 1 };
    previous = t;
    if (run && (!best || run.days > best.days)) best = run;
  }
  return best;
}

/** Rok, ktorý sa ukáže ako prvý: v januári ešte ten minulý. */
export const defaultYear = (today: string) =>
  Number(today.slice(0, 4)) - (today.slice(5, 7) === "01" ? 1 : 0);

export const FIRST_YEAR = 2025;
