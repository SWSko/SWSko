import { describe, expect, it } from "vitest";
import { dropSpikes, isUnverifiedTemp } from "./temp-quality";

const row = (min: number, t: number, ind_kli = 1) => ({
  ind_kli,
  minuta: `2026-08-06T12:${String(min).padStart(2, "0")}:00`,
  t,
});

describe("dropSpikes", () => {
  it("vynechá osamelý skok nahor aj nadol", () => {
    const rows = [row(0, 30), row(1, 41), row(2, 30.2), row(3, 18), row(4, 30.1)];
    expect(dropSpikes(rows).map((r) => r.t)).toEqual([30, 30.2, 30.1]);
  });
  it("skutočnú rýchlu zmenu nechá a stanice nemieša", () => {
    const front = [row(0, 30), row(1, 26), row(2, 22), row(3, 21.5)];
    expect(dropSpikes(front)).toEqual(front);
    const mixed = [row(0, 30), row(1, 5, 2), row(2, 30)];
    expect(dropSpikes(mixed)).toEqual(mixed);
  });
});

describe("isUnverifiedTemp", () => {
  it("označí len hodnoty nad úradným rekordom", () => {
    expect([40.3, 40.4, -41, -41.1, null].map(isUnverifiedTemp)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });
});
