import { describe, expect, it } from "vitest";
import { makeIdw } from "@/lib/idw";

describe("makeIdw", () => {
  const pts: [number, number, number][] = Array.from({ length: 60 }, (_, i) => [
    (i * 137) % 1600,
    (i * 91) % 900,
    ((i * 7) % 40) - 15,
  ]);

  it.each([1.2, 2])("sedí s presným výpočtom (power %s)", (power) => {
    const idw = makeIdw(pts, power);
    for (let x = 0; x < 1600; x += 53)
      for (let y = 0; y < 900; y += 47) {
        let n = 0;
        let d = 0;
        let near = Infinity;
        for (const [qx, qy, v] of pts) {
          const d2 = (qx - x) ** 2 + (qy - y) ** 2;
          near = Math.min(near, d2);
          const w = 1 / Math.max(1, d2) ** power;
          n += w * v;
          d += w;
        }
        const r = idw(x, y);
        expect(Math.abs(r.value - n / d)).toBeLessThan(0.02);
        expect(r.near).toBe(near);
      }
  });

  it("na stanici vráti jej hodnotu a zvláda jediný bod", () => {
    expect(makeIdw([[5, 5, -3.4]])(900, 700).value).toBeCloseTo(-3.4);
    expect(
      makeIdw([
        [0, 0, 10],
        [1e6, 1e6, 0],
      ])(0, 0).value,
    ).toBeCloseTo(10, 3);
  });
});
