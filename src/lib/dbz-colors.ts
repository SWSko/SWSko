/**
 * Farby odrazivosti radaru podľa stupnice, na ktorú sú ľudia zvyknutí z webu SHMÚ:
 * modrá → zelená (20) → žltá (30) → oranžová (40) → červená (50) → fialová (60+), plynulý prechod.
 * Používa ich server pri kreslení snímok aj všetky legendy.
 */
type Rgb = [number, number, number];

const DBZ_STOPS: Array<[dbz: number, color: string]> = [
  [0, "#0048a4"],
  [12, "#00a850"],
  [20, "#04f400"],
  [30, "#f0e000"],
  [38, "#fcac00"],
  [43, "#fc7400"],
  [50, "#f40800"],
  [55, "#cc0800"],
  [59.5, "#941000"],
  [63.5, "#a02454"],
  [68.5, "#c848c4"],
  [75.5, "#f874f8"],
];

/** Rozsah a popisky farebného pásu v legendách. */
export const DBZ_SCALE_MAX = 70;
export const DBZ_TICKS = [0, 10, 20, 30, 40, 50, 60];

const parse = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as Rgb;
const STOPS = DBZ_STOPS.map(([dbz, c]) => ({ dbz, rgb: parse(c) }));

function mix(dbz: number): Rgb {
  const next = STOPS.findIndex((s) => s.dbz > dbz);
  if (next === 0) return STOPS[0]!.rgb;
  if (next < 0) return STOPS[STOPS.length - 1]!.rgb;
  const a = STOPS[next - 1]!;
  const b = STOPS[next]!;
  const t = (dbz - a.dbz) / (b.dbz - a.dbz);
  return a.rgb.map((v, i) => Math.round(v + (b.rgb[i]! - v) * t)) as Rgb;
}

// snímka má milióny bodov, preto hotová tabuľka po 0,5 dBZ (rovnaký krok ako SHMÚ)
const TABLE = Array.from({ length: 152 }, (_, i) => mix(i / 2));

export const dbzColor = (dbz: number): Rgb =>
  TABLE[Math.min(TABLE.length - 1, Math.max(0, Math.round(dbz * 2)))]!;

export const dbzHex = (dbz: number) =>
  `#${dbzColor(dbz)
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

/** Farebné zastávky úseku stupnice; `at` je poloha 0–1. */
export function dbzStops(from = 0, to = DBZ_SCALE_MAX): Array<{ at: number; color: string }> {
  return [from, ...DBZ_STOPS.map(([d]) => d).filter((d) => d > from && d < to), to].map((d) => ({
    at: (d - from) / (to - from),
    color: dbzHex(d),
  }));
}

export const dbzCssGradient = (from?: number, to?: number) =>
  `linear-gradient(to right, ${dbzStops(from, to)
    .map((s) => `${s.color} ${(s.at * 100).toFixed(1)}%`)
    .join(", ")})`;
