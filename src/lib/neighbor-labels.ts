/** Hľadanie miesta pre názvy susedných štátov v pozadí mapy (súradnice v pixeloch rámika). */
export type Ring = [number, number][];
export type LabelShape = { name: string; rings: Ring[] };
export type PlacedLabel = { name: string; x: number; y: number };

const inRing = (ring: Ring, x: number, y: number) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/** Odhad šírky názvu (verzálky s rozostupom). */
export const labelWidth = (name: string, font: number) => name.length * font * 0.95;

/**
 * Každý štát dostane miesto, kde sa jeho názov celý vojde do viditeľnej časti územia,
 * čo najďalej od okrajov rámika a od domácej krajiny. Kam sa nevojde, tam nie je.
 */
export function placeLabels(
  shapes: LabelShape[],
  home: Ring[],
  size: { w: number; h: number },
  font: number,
): PlacedLabel[] {
  const COLS = 26;
  const ROWS = 16;
  const marginX = size.w * 0.025;
  const marginY = size.h * 0.06;
  const homePts = home.flatMap((r) => r.filter((_, i) => i % 3 === 0));
  const out: PlacedLabel[] = [];
  for (const s of shapes) {
    const hw = labelWidth(s.name, font) / 2;
    const hh = font * 0.9;
    const rings = s.rings.filter((r) => {
      const xs = r.map((p) => p[0]);
      const ys = r.map((p) => p[1]);
      return (
        Math.max(...xs) > 0 &&
        Math.min(...xs) < size.w &&
        Math.max(...ys) > 0 &&
        Math.min(...ys) < size.h
      );
    });
    if (!rings.length) continue;
    let best: (PlacedLabel & { score: number }) | null = null;
    for (let i = 0; i <= COLS; i++) {
      for (let j = 0; j <= ROWS; j++) {
        const x = marginX + hw + (i / COLS) * (size.w - 2 * (marginX + hw));
        const y = marginY + hh + (j / ROWS) * (size.h - 2 * (marginY + hh));
        // ľavé rohy patria tlačidlám mapy
        if (x - hw < 64 && (y - hh < 84 || y + hh > size.h - 64)) continue;
        // vpravo dole býva na počítači legenda
        if (size.w >= 640 && x + hw > size.w - 150 && y + hh > size.h - 90) continue;
        const spots: Ring = [
          [x - hw, y - hh],
          [x + hw, y - hh],
          [x - hw, y + hh],
          [x + hw, y + hh],
          [x, y - hh],
          [x, y + hh],
        ];
        if (!rings.some((r) => spots.every(([a, b]) => inRing(r, a, b)))) continue;
        let near = 90;
        for (const [a, b] of homePts) {
          const dx = Math.max(0, Math.abs(a - x) - hw);
          const dy = Math.max(0, Math.abs(b - y) - hh);
          near = Math.min(near, Math.hypot(dx, dy));
        }
        if (near < 5) continue;
        const edge = Math.min(90, x - hw, size.w - x - hw, y - hh, size.h - y - hh);
        const score = near + edge;
        if (!best || score > best.score) best = { name: s.name, x, y, score };
      }
    }
    if (best) out.push({ name: best.name, x: best.x, y: best.y });
  }
  return out;
}
