import { describe, expect, it } from "vitest";
import { buildLightningBalance } from "./lightning-balance";

describe("blesková bilancia", () => {
  const rows = [
    { day: "2026-12-08", okres: "Nitra", strikes: 5 },
    { day: "2026-12-08", okres: "Levice", strikes: 2 },
    { day: "2026-12-07", okres: "Nitra", strikes: 10 },
    { day: "2026-12-02", okres: "Nitra", strikes: 1 },
    { day: "2026-12-01", okres: "Nitra", strikes: 4 },
    { day: "2026-07-15", okres: "Levice", strikes: 300 },
    { day: "2025-07-15", okres: "Levice", strikes: 999 },
  ];
  const b = buildLightningBalance(rows, "2026-12-08");

  it("spočíta dnes, včera, 7 dní, 30 dní a rok", () => {
    expect(b.today).toBe(7);
    expect(b.yesterday).toBe(10);
    expect(b.d7).toBe(18); // 2. 12. – 8. 12., bez 1. 12.
    expect(b.d30).toBe(22);
    expect(b.year).toBe(322); // minulý rok sa nepočíta
  });

  it("okresy radí podľa ročného súčtu a nájde najsilnejší deň", () => {
    expect(b.okresy.map((o) => o.okres)).toEqual(["Levice", "Nitra"]);
    expect(b.okresy[1]).toMatchObject({ today: 5, yesterday: 10, d7: 16, d30: 20, year: 20 });
    expect(b.bestDay).toEqual({ day: "2026-07-15", strikes: 300 });
    expect(b.firstDay).toBe("2026-07-15");
  });

  it("graf má 30 dní vrátane dní bez bleskov", () => {
    expect(b.days).toHaveLength(30);
    expect(b.days[29]).toEqual({ day: "2026-12-08", strikes: 7 });
    expect(b.days[28]).toEqual({ day: "2026-12-07", strikes: 10 });
    expect(b.days[0]).toEqual({ day: "2026-11-09", strikes: 0 });
  });
});
