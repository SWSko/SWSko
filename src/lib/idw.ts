/**
 * Interpolácia plochy zo staníc (váha = 1 / vzdialenosť² ^ power).
 * Mocnina sa berie z tabuľky podľa bitov čísla – výsledok je na oko totožný
 * a pri stovkách staníc zo susedných krajín asi šesťkrát rýchlejší.
 */
const SHIFT = 13;
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
const bitsOf = (v: number) => {
  f32[0] = v;
  return u32[0]! >>> SHIFT;
};
const BASE = bitsOf(1);
const MAX_D2 = 2 ** 30;
const tables = new Map<number, Float64Array>();

function table(power: number): Float64Array {
  let t = tables.get(power);
  if (!t) {
    t = new Float64Array(bitsOf(MAX_D2) - BASE + 1);
    for (let i = 0; i < t.length; i++) {
      u32[0] = ((i + BASE) << SHIFT) + (1 << (SHIFT - 1));
      t[i] = f32[0]! ** -power;
    }
    tables.set(power, t);
  }
  return t;
}

export type IdwResult = { value: number; /** vzdialenosť² k najbližšiemu bodu */ near: number };

/** Vráti funkciu na výpočet hodnoty v bode; výsledný objekt sa pri každom volaní prepisuje. */
export function makeIdw(
  points: readonly (readonly [number, number, number])[],
  power = 1.2,
): (x: number, y: number) => IdwResult {
  const N = points.length;
  const X = Float64Array.from(points, (p) => p[0]);
  const Y = Float64Array.from(points, (p) => p[1]);
  const V = Float64Array.from(points, (p) => p[2]);
  const T = table(power);
  const out: IdwResult = { value: 0, near: Infinity };
  return (x, y) => {
    let n = 0;
    let d = 0;
    let near = Infinity;
    for (let i = 0; i < N; i++) {
      const dx = X[i]! - x;
      const dy = Y[i]! - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < near) near = d2;
      f32[0] = d2 < 1 ? 1 : d2 < MAX_D2 ? d2 : MAX_D2;
      const w = T[(u32[0]! >>> SHIFT) - BASE]!;
      n += w * V[i]!;
      d += w;
    }
    out.value = n / d;
    out.near = near;
    return out;
  };
}
