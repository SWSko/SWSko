import { describe, expect, it } from "vitest";
import { snowTable, snowTableLayout } from "./snow-table";

describe("snowTable", () => {
  it("zoskupí hlásenia podľa okresu a výšky, najvyšší sneh prvý", () => {
    const rows = snowTable([
      { okres: "Poprad", depth: 10, elevation: 650 },
      { okres: "Poprad", depth: 25, elevation: 700 },
      { okres: "Poprad", depth: 60, elevation: 900 },
      { okres: "Nitra", depth: 3, elevation: 150 },
      { okres: "Brezno", depth: 80, elevation: null },
      { okres: null, depth: 99, elevation: 100 },
    ]);
    expect(rows.map((r) => [r.okres, r.max])).toEqual([
      ["Brezno", 80],
      ["Poprad", 60],
      ["Nitra", 3],
    ]);
    expect(rows[0]!.cells).toEqual([null, null, null, null]);
    expect(rows[1]!.cells).toEqual([null, null, { max: 25, n: 2 }, { max: 60, n: 1 }]);
  });
});

describe("snowTableLayout", () => {
  it("zmestí aj všetkých 79 okresov", () => {
    const l = snowTableLayout(79, 820, 32, 54);
    expect(l.columns).toBe(2);
    expect(l.perColumn * l.columns).toBeGreaterThanOrEqual(79);
    expect(l.perColumn * l.rowHeight).toBeLessThanOrEqual(820.001);
  });
  it("málo okresov nechá v jednom stĺpci", () => {
    expect(snowTableLayout(5, 820, 32, 54)).toEqual({ columns: 1, perColumn: 5, rowHeight: 54 });
  });
});
