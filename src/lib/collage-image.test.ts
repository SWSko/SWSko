import { describe, expect, it } from "vitest";
import { collageCells, collageLayouts } from "./collage-image";

describe("rozloženie koláže", () => {
  it("dva obrázky vedľa seba a pod sebou", () => {
    expect(collageCells(2, "row")).toMatchObject({ w: 2472, h: 1248 });
    expect(collageCells(2, "column")).toMatchObject({ w: 1248, h: 2472 });
  });
  it("tretí obrázok v mriežke je v strede spodného radu", () => {
    const { w, cells } = collageCells(3, "grid");
    expect(cells[2]!.x + cells[2]!.size / 2).toBe(w / 2);
  });
  it("políčka sa neprekrývajú a nevytŕčajú z plátna", () => {
    for (const n of [2, 3, 4])
      for (const layout of collageLayouts(n)) {
        const { w, h, cells } = collageCells(n, layout);
        expect(cells).toHaveLength(n);
        cells.forEach((a, i) => {
          expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(0);
          expect(a.x + a.size).toBeLessThanOrEqual(w);
          expect(a.y + a.size).toBeLessThanOrEqual(h);
          for (const b of cells.slice(i + 1))
            expect(Math.abs(a.x - b.x) >= a.size || Math.abs(a.y - b.y) >= a.size).toBe(true);
        });
      }
  });
});
