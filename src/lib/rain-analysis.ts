/**
 * Analýza zrážok: radarový odhad úhrnu upravený podľa zrážkomerov (rovnaká myšlienka ako qPrec
 * na SHMÚ). Radar dáva tvar polí, zrážkomery správne množstvo – samotný radar v horách a pri
 * snežení úhrny často podhodnotí a inde zase nadhodnotí.
 */
import { decodeRain, fromCell, rainAt, RAIN_GRID, toCell } from "@/lib/rain-grid";

export const HOUR = 3_600_000;
export const RAIN_HOURS = 24;

/** Jedna hodina: radar ako text (pozri `encodeRain`) a úhrny zrážkomerov [id, šírka, dĺžka, mm]. */
export type RainHour = {
  /** koniec hodiny [ms] */
  end: number;
  radar: string | null;
  gauges: [id: string, lat: number, lon: number, mm: number][];
};
type Gauge = { lat: number; lon: number; x: number; y: number; mm: number[]; radar: number[] };
export type RainGauge = { lat: number; lon: number; totals: number[] };
export type RainAnalysis = {
  /** úhrn od začiatku obdobia po koniec 1., 2. … hodiny */
  totals: Float32Array[];
  /** použité zrážkomery a ich namerané úhrny od začiatku obdobia po koniec každej hodiny */
  gauges: RainGauge[];
  /** zrážkomery merali každú hodinu, ich úhrny sú teda celé */
  measured: boolean;
  /** konce hodín, pre ktoré chýba radar */
  missing: number[];
};

/** Hodina bez radaru aj bez zrážkomerov; úhrn s ňou by bol nižší, než naozaj spadlo. */
export const isEmptyHour = (h: RainHour) => !h.radar && h.gauges.length < MIN_GAUGES;
/** Menej zrážkomerov znamená výpadok, hodina sa vtedy počíta len z radaru. */
export const MIN_GAUGES = 50;

const { cols: C, rows: R } = RAIN_GRID;
const N = C * R;

/** Koniec poslednej celej hodiny, pre ktorú už má SHMÚ radar aj zrážkomery. */
export const lastRainHour = (now = Date.now()) => Math.floor((now - 20 * 60_000) / HOUR) * HOUR;

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 73.5);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Vplyv zrážkomera so vzdialenosťou: silný do 10 km, slabý plynule doznie do 90 km. */
const REACH = 90;
const weight = (d: number) =>
  d > REACH
    ? 0
    : (Math.exp((-d * d) / (2 * 5 * 5)) + 0.02 * Math.exp(-d / 18)) * (1 - (d / REACH) ** 2) ** 2;
/** Malá váha samotného radaru; rozhoduje len tam, kde nablízku nie je zrážkomer. */
const SELF = 0.003;

/** Jemné vyhladenie (3 × 3 bunky), aby mapa nebola zrnitá. */
function smooth(a: Float32Array): Float32Array {
  const rows = new Float32Array(N);
  for (let r = 0; r < R; r++) {
    const from = r * C;
    const to = from + C - 1;
    for (let i = from; i <= to; i++)
      rows[i] = a[i > from ? i - 1 : i]! * 0.25 + a[i]! * 0.5 + a[i < to ? i + 1 : i]! * 0.25;
  }
  const out = new Float32Array(N);
  for (let r = 0; r < R; r++) {
    const up = r > 0 ? -C : 0;
    const down = r < R - 1 ? C : 0;
    for (let i = r * C, to = i + C; i < to; i++)
      out[i] = rows[i + up]! * 0.25 + rows[i]! * 0.5 + rows[i + down]! * 0.25;
  }
  return out;
}

/** Skúšané mocniny tvaru radaru; všetky sa dajú rátať odmocninou, ktorá je oveľa rýchlejšia. */
const POWERS: { p: number; of: (x: number) => number }[] = [
  { p: 0.25, of: (x) => Math.sqrt(Math.sqrt(x)) },
  { p: 0.5, of: Math.sqrt },
  { p: 0.75, of: (x) => Math.sqrt(x) * Math.sqrt(Math.sqrt(x)) },
  { p: 1, of: (x) => x },
];

/** Zrážkomer, ktorý zjavne nemeria (zamrznutý, upchatý) alebo hlási nezmysel. */
function isFaulty(g: Gauge, all: Gauge[]): boolean {
  const near = all
    .filter((q) => q !== g)
    .map((q) => ({ d: km(g, q), mm: sum(q.mm) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 6)
    .map((q) => q.mm)
    .sort((a, b) => a - b);
  if (near.length < 6) return false;
  const median = (near[2]! + near[3]!) / 2;
  const mm = sum(g.mm);
  const radar = sum(g.radar);
  return (
    (median > 4 && mm < median / 4 && (radar > 1 || near[0]! > 2.5 * mm)) ||
    (mm > 8 && mm > 4 * Math.max(median, radar))
  );
}

/**
 * Nakoľko sa dá veriť tvaru radarových polí (0,25 – 1). Skúsi sa, ktorá hodnota najlepšie
 * uhádne zrážkomery, ktoré sa do výpočtu nedali; v lete pri búrkach vyjde viac než v zime.
 */
function radarTrust(gauges: Gauge[]): (ratio: number) => number {
  const mm = gauges.map((g) => sum(g.mm));
  const radar = gauges.map((g) => sum(g.radar));
  const error = POWERS.map(() => 0);
  gauges.forEach((g, i) => {
    let t = SELF;
    let a = SELF * radar[i]!;
    let b = a;
    gauges.forEach((q, j) => {
      const w = i === j ? 0 : weight(km(g, q));
      t += w;
      a += w * mm[j]!;
      b += w * radar[j]!;
    });
    POWERS.forEach(({ of }, k) => {
      error[k]! += ((a / t) * of((radar[i]! + 1) / (b / t + 1)) - mm[i]!) ** 2;
    });
  });
  return POWERS[error.indexOf(Math.min(...error))]!.of;
}

/** Spojí radar a zrážkomery za všetky hodiny a postupne ich sčíta. */
export function analyseRain(hours: RainHour[]): RainAnalysis {
  const radar = hours.map((h) => smooth(h.radar ? decodeRain(h.radar) : new Float32Array(N)));
  const measured = hours.map((h) => new Map(h.gauges.map((g) => [g[0], g])));
  // výpadok staníc v jednej hodine nesmie vyradiť všetky zrážkomery
  const used = measured.map((m) => m.size >= MIN_GAUGES);
  const some = measured.findIndex((_, i) => used[i]);
  let gauges: Gauge[] = [];
  for (const [id, lat, lon] of some < 0 ? [] : hours[some]!.gauges) {
    if (!measured.every((m, i) => !used[i] || m.has(id))) continue;
    const [x, y] = toCell(lat, lon);
    if (x < 0 || y < 0 || x >= C || y >= R) continue;
    gauges.push({
      lat,
      lon,
      x,
      y,
      mm: measured.map((m, i) => (used[i] ? m.get(id)![3] : 0)),
      radar: radar.map((r, i) => (used[i] ? rainAt(r, x, y) : 0)),
    });
  }
  const all = gauges;
  gauges = all.filter((g) => !isFaulty(g, all));
  const trust = radarTrust(gauges);

  // váhy zrážkomerov stačí rátať v každej štvrtej bunke, medzi nimi sa menia plynule
  const G = 4;
  const gc = Math.ceil(C / G) + 1;
  const gr = Math.ceil(R / G) + 1;
  const H = hours.length;
  const weights = new Float32Array(gc * gr);
  const mmAt = new Float32Array(gc * gr * H);
  const radarAt = new Float32Array(gc * gr * H);
  for (let r = 0; r < gr; r++)
    for (let c = 0; c < gc; c++) {
      const i = r * gc + c;
      const here = fromCell(c * G, r * G);
      for (const g of gauges) {
        const w = weight(km(here, g));
        if (!w) continue;
        weights[i]! += w;
        for (let h = 0; h < H; h++) {
          mmAt[i * H + h]! += w * g.mm[h]!;
          radarAt[i * H + h]! += w * g.radar[h]!;
        }
      }
    }

  const totals = hours.map(() => new Float32Array(N));
  const part = new Float64Array(H);
  const estimate = (rad: number, mm: number, near: number, soft: number, t: number) => {
    const a = (mm + SELF * rad) / t;
    return a <= 0 ? 0 : a * trust((rad + soft) / ((near + SELF * rad) / t + soft));
  };
  for (let r = 0; r < R; r++) {
    const gy = (r + 0.5) / G;
    const fy = gy % 1;
    for (let c = 0; c < C; c++) {
      const i = r * C + c;
      const gx = (c + 0.5) / G;
      const fx = gx % 1;
      // štyri susedné body hrubej siete a ich podiel
      const k = Math.floor(gy) * gc + Math.floor(gx);
      const kd = k + gc;
      const a = (1 - fx) * (1 - fy);
      const b = fx * (1 - fy);
      const d = (1 - fx) * fy;
      const e = fx * fy;
      const t =
        weights[k]! * a + weights[k + 1]! * b + weights[kd]! * d + weights[kd + 1]! * e + SELF;
      let radSum = 0;
      let mmSum = 0;
      let nearSum = 0;
      let partSum = 0;
      for (let h = 0; h < H; h++) {
        part[h] = 0;
        if (!used[h]) continue;
        const p = k * H + h;
        const q = kd * H + h;
        const rad = radar[h]![i]!;
        const mm = mmAt[p]! * a + mmAt[p + H]! * b + mmAt[q]! * d + mmAt[q + H]! * e;
        const near = radarAt[p]! * a + radarAt[p + H]! * b + radarAt[q]! * d + radarAt[q + H]! * e;
        radSum += rad;
        mmSum += mm;
        nearSum += near;
        part[h] = estimate(rad, mm, near, 0.2, t);
        partSum += part[h]!;
      }
      // celkový úhrn je presnejší než súčet hodín; hodiny určia len jeho rozdelenie v čase
      const scale = partSum > 0 ? estimate(radSum, mmSum, nearSum, 1, t) / partSum : 0;
      let total = 0;
      for (let h = 0; h < H; h++) {
        total += used[h] ? part[h]! * scale : radar[h]![i]!;
        totals[h]![i] = total;
      }
    }
  }
  return {
    totals: totals.map(smooth),
    gauges: gauges.map(({ lat, lon, mm }) => {
      let total = 0;
      return { lat, lon, totals: mm.map((v) => (total += v)) };
    }),
    measured: gauges.length > 0 && used.every(Boolean),
    missing: hours.filter((h) => !h.radar).map((h) => h.end),
  };
}

/** Úhrn v desatinnom čase (0 = začiatok, 24 = koniec); medzi hodinami pribúda rovnomerne. */
export function rainTotalAt({ totals }: RainAnalysis, hour: number): Float32Array {
  const i = Math.min(totals.length, Math.max(0, hour));
  const before = totals[Math.floor(i) - 1];
  const after = totals[Math.ceil(i) - 1];
  const f = i % 1;
  if (!after) return new Float32Array(N);
  if (!f) return after;
  return after.map((v, k) => (before?.[k] ?? 0) * (1 - f) + v * f);
}

/** Nameraný úhrn zrážkomera v desatinnom čase. */
export function gaugeTotalAt({ totals }: RainGauge, hour: number): number {
  const before = totals[Math.floor(hour) - 1] ?? 0;
  const after = totals[Math.ceil(hour) - 1] ?? 0;
  return before + (after - before) * (hour % 1);
}

export type RainPeak = { lat: number; lon: number; mm: number; okres: string };

type Okres = (lat: number, lon: number) => string;

/** Najvyššie hodnoty na Slovensku, aspoň 40 km od seba. */
function pickPeaks(points: Omit<RainPeak, "okres">[], okres: Okres, count: number): RainPeak[] {
  const out: RainPeak[] = [];
  for (const p of points.sort((a, b) => b.mm - a.mm)) {
    if (out.length >= count) break;
    if (out.some((q) => km(p, q) < 40)) continue;
    const name = okres(p.lat, p.lon);
    if (name) out.push({ ...p, okres: name });
  }
  return out;
}

/** Miesta s najväčším odhadovaným úhrnom. */
export function rainPeaks(values: Float32Array, okres: Okres, count = 5): RainPeak[] {
  const local: Omit<RainPeak, "okres">[] = [];
  for (let r = 1; r < R - 1; r++)
    for (let c = 1; c < C - 1; c++) {
      const i = r * C + c;
      const v = values[i]!;
      if (v < 1 || v < values[i - 1]! || v < values[i + 1]!) continue;
      if (v >= values[i - C]! && v >= values[i + C]!)
        local.push({ ...fromCell(c + 0.5, r + 0.5), mm: v });
    }
  return pickPeaks(local, okres, count);
}

/** Najvyššie namerané úhrny; pri výpadku zrážkomerov najvyššie odhady. */
export function dayPeaks(
  day: RainAnalysis,
  hour: number,
  values: Float32Array,
  okres: Okres,
  count = 5,
): RainPeak[] {
  if (!day.measured) return rainPeaks(values, okres, count);
  const points = day.gauges.map((g) => ({ lat: g.lat, lon: g.lon, mm: gaugeTotalAt(g, hour) }));
  return pickPeaks(
    points.filter((p) => p.mm >= 1),
    okres,
    count,
  );
}
export const peaksTitle = (day: RainAnalysis) =>
  day.measured ? "Najvyšší nameraný úhrn zrážok" : "Najvyšší úhrn zrážok podľa odhadu";

export const fmtRain = (mm: number) =>
  mm < 0.1 ? "0" : mm >= 10 ? String(Math.round(mm)) : mm.toFixed(1).replace(".", ",");
