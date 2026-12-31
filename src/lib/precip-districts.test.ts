import { describe, expect, it } from "vitest";
import { districtIsWet, districtPeak, featureAreaKm2 } from "./precip-districts";

describe("zrážky v okrese podľa radaru", () => {
  it("prevažne slabé zrážky ostanú slabé, aj keď je v nich pár silnejších bodov", () => {
    expect(districtPeak([...Array(40).fill(18), 27, 28, 29, 30, 31])).toBe(18);
  });
  it("mierne sú, až keď ich má aspoň 40 % zasiahnutej plochy", () => {
    expect(districtPeak([...Array(22).fill(18), ...Array(18).fill(28)])).toBe(28);
    expect(districtPeak([...Array(28).fill(18), ...Array(12).fill(28)])).toBe(18);
  });
  it("búrkové jadro sa v slabých zrážkach nestratí, jeden šumový bod nerozhodne", () => {
    expect(districtPeak([...Array(60).fill(18), 52, 50, 48, 47, 46])).toBe(46);
    expect(districtPeak([...Array(60).fill(18), 60])).toBe(18);
  });
  it("stále body na horských hrebeňoch neurobia z okresu výdatné zrážky", () => {
    expect(districtPeak([42, 41, 41, 41, 38, 37, ...Array(130).fill(20)])).toBe(20);
  });
  it("okrajový pás nezafarbí celý okres, búrka áno", () => {
    expect(districtIsWet(5, 8, 1000, 20)).toBe(false);
    expect(districtIsWet(20, 8, 1000, 20)).toBe(true);
    expect(districtIsWet(5, 8, 1000, 46)).toBe(true);
  });
  it("plocha okresu", () => {
    const ring = [
      [19, 48],
      [20, 48],
      [20, 49],
      [19, 49],
      [19, 48],
    ];
    const km2 = featureAreaKm2({
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates: [ring] },
    });
    expect(km2).toBeGreaterThan(8000);
    expect(km2).toBeLessThan(8400);
  });
});
