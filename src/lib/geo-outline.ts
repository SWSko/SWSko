import type { Feature, FeatureCollection, MultiLineString, Position } from "geojson";

/** Kľúč bodu – zaokrúhlenie zjednotí rovnaké vrcholy susedných okresov. */
const key = (p: Position) => `${p[0]!.toFixed(5)},${p[1]!.toFixed(5)}`;

function ringsOf(f: Feature): Position[][] {
  const g = f.geometry;
  if (!g) return [];
  if (g.type === "Polygon") return g.coordinates;
  if (g.type === "MultiPolygon") return g.coordinates.flat();
  return [];
}

type Poly = { rings: Position[][]; minX: number; minY: number; maxX: number; maxY: number };

function polysOf(fc: FeatureCollection): Poly[] {
  const out: Poly[] = [];
  for (const f of fc.features) {
    const g = f.geometry;
    if (!g) continue;
    const list =
      g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const rings of list) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const [x, y] of rings[0] ?? []) {
        if (x! < minX) minX = x!;
        if (x! > maxX) maxX = x!;
        if (y! < minY) minY = y!;
        if (y! > maxY) maxY = y!;
      }
      out.push({ rings, minX, minY, maxX, maxY });
    }
  }
  return out;
}

function inRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi! > y !== yj! > y && x < ((xj! - xi!) * (y - yi!)) / (yj! - yi!) + xi!) inside = !inside;
  }
  return inside;
}

function inAny(x: number, y: number, polys: Poly[]): boolean {
  for (const p of polys) {
    if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) continue;
    if (!inRing(x, y, p.rings[0]!)) continue;
    if (p.rings.slice(1).some((h) => inRing(x, y, h))) continue;
    return true;
  }
  return false;
}

/** O koľko stupňov (~200 m) sa odsunieme od hrany na obe strany. */
const NUDGE = 0.002;
/** Najkratší úsek obrysu v stupňoch (~4 km). */
const MIN_LINE = 0.04;

/**
 * Vonkajšia hranica krajiny z jej okresov: hrana, ktorú zdieľajú dva okresy,
 * je vnútorná a vypadne. Keď susedné okresy nemajú rovnaké vrcholy, rozhodne
 * test: vonkajšia hrana má na jednej strane územie mimo všetkých okresov.
 */
export function outlineOf(fc: FeatureCollection): FeatureCollection<MultiLineString> {
  const count = new Map<string, number>();
  const segKey = (a: Position, b: Position) => {
    const ka = key(a);
    const kb = key(b);
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
  };
  const rings = fc.features.flatMap(ringsOf);
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const k = segKey(ring[i - 1]!, ring[i]!);
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  const polys = polysOf(fc);
  const outer = (a: Position, b: Position) => {
    if (count.get(segKey(a, b)) !== 1) return false;
    const dx = b[0]! - a[0]!;
    const dy = b[1]! - a[1]!;
    const len = Math.hypot(dx, dy);
    if (!len) return false;
    const mx = (a[0]! + b[0]!) / 2;
    const my = (a[1]! + b[1]!) / 2;
    const nx = (-dy / len) * NUDGE;
    const ny = (dx / len) * NUDGE;
    return !inAny(mx + nx, my + ny, polys) || !inAny(mx - nx, my - ny, polys);
  };
  const lines: Position[][] = [];
  for (const ring of rings) {
    let cur: Position[] = [];
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1]!;
      const b = ring[i]!;
      if (outer(a, b)) {
        if (!cur.length) cur.push(a);
        cur.push(b);
      } else if (cur.length) {
        lines.push(cur);
        cur = [];
      }
    }
    if (cur.length) lines.push(cur);
  }
  // drobné zvyšky vnútorných hrán (kratšie ako ~4 km) nie sú hranica krajiny
  const lineLen = (l: Position[]) =>
    l.reduce(
      (sum, p, i) => (i ? sum + Math.hypot(p[0]! - l[i - 1]![0]!, p[1]! - l[i - 1]![1]!) : 0),
      0,
    );
  const kept = lines.filter((l) => lineLen(l) >= MIN_LINE);
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: kept } },
    ],
  };
}
