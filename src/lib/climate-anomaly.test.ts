import { describe, expect, it } from "vitest";
import {
  dayIndex,
  periodDays,
  precipClass,
  stationAnomaly,
  summarize,
  tempClass,
  type NormalStation,
  type RecentStation,
} from "./climate-anomaly";

const normal: NormalStation = {
  id: 1,
  name: "Test",
  lat: 48,
  lon: 18,
  region: "zapad",
  tx: new Array(366).fill(10),
  tn: new Array(366).fill(2),
  p: new Array(366).fill(2),
};
const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
const recent = (patch: Partial<RecentStation>): RecentStation => ({
  id: 1,
  tx: [12, 12, 12, 12, 12],
  tn: [4, 4, 4, 4, 4],
  p: [0, 5, 0, 0, 0],
  obsTx: [11, null, 13, null, null],
  obsTn: [3, 3, 3, 3, 3],
  ...patch,
});

describe("odchýlka od normálu 1991–2020", () => {
  it("index dňa v priestupnom kalendári", () => {
    expect(dayIndex("2026-01-01")).toBe(0);
    expect(dayIndex("2026-03-01")).toBe(60);
    expect(dayIndex("2026-12-31")).toBe(365);
  });

  it("obdobie: posledných 7 dní, 30 dní a mesiac posledného ukončeného dňa", () => {
    const list = ["2026-11-29", "2026-11-30", ...days];
    expect(periodDays(list, "7d")).toHaveLength(7);
    expect(periodDays(list, "month")).toEqual(days);
    expect(periodDays(["2026-11-29", "2026-11-30"], "month")).toEqual(["2026-11-29", "2026-11-30"]);
  });

  it("teplota je rozdiel priemeru (max+min)/2 oproti normálu, zrážky percento normálu", () => {
    const a = stationAnomaly(normal, recent({}), days, days);
    expect(a.temp).toBeCloseTo(2);
    expect(a.precip).toBe(5);
    expect(a.precipNormal).toBe(10);
    expect(a.precipPct).toBeCloseTo(50);
    expect(a.obsMax).toBeCloseTo(12);
    expect(a.obsMin).toBeCloseTo(3);
  });

  it("chýbajúci deň zrážok sa nepočíta ako nula", () => {
    const a = stationAnomaly(normal, recent({ p: [0, 5, null, 0, 0] }), days, days);
    expect(a.precip).toBeNull();
    expect(a.precipPct).toBeNull();
  });

  it("pri menej ako 80 % dní sa teplotná odchýlka neuvádza", () => {
    const a = stationAnomaly(normal, recent({ tx: [12, 12, 12, null, null] }), days, days);
    expect(a.temp).toBeNull();
  });

  it("súhrn oblasti vynechá stanice bez údajov", () => {
    const ok = stationAnomaly(normal, recent({}), days, days);
    const bad = stationAnomaly(
      normal,
      recent({ p: [null, 5, 0, 0, 0], tx: [null, null, null, null, null] }),
      days,
      days,
    );
    const s = summarize([ok, bad]);
    expect(s.temp).toBeCloseTo(2);
    expect(s.precipPct).toBeCloseTo(50);
  });

  it("slovné hodnotenie", () => {
    expect(tempClass(-3.5).label).toBe("Silne podnormálne");
    expect(tempClass(0.4).label).toBe("V norme");
    expect(tempClass(1.8).label).toBe("Nadnormálne");
    expect(precipClass(40).label).toBe("Veľmi sucho");
    expect(precipClass(100).label).toBe("V norme");
    expect(precipClass(250).label).toBe("Veľmi vlhko");
  });
});
