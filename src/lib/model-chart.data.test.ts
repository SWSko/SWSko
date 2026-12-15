import { describe, expect, it } from "vitest";
import {
  chartRows,
  currentHourKey,
  modelReach,
  openMeteoSeries,
  ownSeries,
  shiftHour,
  type HourSeries,
} from "./model-chart.data";
import type { AladinDistricts } from "./district-forecast.data";

describe("shiftHour", () => {
  it("posúva cez polnoc a späť", () => {
    expect(shiftHour("2026-12-15T23:00", 2)).toBe("2026-12-16T01:00");
    expect(shiftHour("2026-12-16T00:00", -1)).toBe("2026-12-15T23:00");
  });
});

describe("openMeteoSeries", () => {
  it("zrážky posunie na začiatok hodiny, teplotu nechá", () => {
    const src = openMeteoSeries(
      {
        hourly: {
          time: ["2026-12-15T10:00", "2026-12-15T11:00"],
          temperature_2m_gfs_seamless: [1, 2],
          precipitation_gfs_seamless: [0.5, 1.2],
          temperature_2m_ecmwf_ifs025: [null, null],
        },
      },
      ["gfs_seamless", "ecmwf_ifs025"],
    );
    expect(src.gfs_seamless.t.get("2026-12-15T11:00")).toBe(2);
    expect(src.gfs_seamless.p.get("2026-12-15T10:00")).toBe(1.2);
    expect(src.gfs_seamless.p.get("2026-12-15T09:00")).toBe(0.5);
    // model bez hodnôt sa vynechá
    expect(src.ecmwf_ifs025).toBeUndefined();
  });
});

describe("ownSeries", () => {
  it("číta okres z districts.json", () => {
    const data = {
      hourly: {
        times: ["2026-12-15T10:00", "2026-12-15T11:00"],
        districts: { Senec: { t: [3, null], p: [0, 0.4] } },
      },
    } as unknown as AladinDistricts;
    const s = ownSeries(data, "Senec")!;
    expect(s.t.get("2026-12-15T10:00")).toBe(3);
    expect(s.t.has("2026-12-15T11:00")).toBe(false);
    expect(s.p.get("2026-12-15T11:00")).toBe(0.4);
    expect(ownSeries(data, "Nitra")).toBeNull();
    expect(ownSeries(null, "Senec")).toBeNull();
  });
});

function series(start: string, temps: number[], precs: number[]): HourSeries {
  const s: HourSeries = { t: new Map(), p: new Map() };
  temps.forEach((v, i) => s.t.set(shiftHour(start, i), v));
  precs.forEach((v, i) => s.p.set(shiftHour(start, i), v));
  return s;
}

describe("chartRows", () => {
  const a = series("2026-12-15T00:00", [0, 1, 2, 3, 4, 5], [0.1, 0.2, 0.3, 1, 1, 1]);

  it("súčet zrážok po blokoch zarovnaných na hodinu", () => {
    const rows = chartRows({ a }, ["a"], "2026-12-15T01:00", 5, 3);
    expect(rows.map((r) => r.time)).toEqual([
      "2026-12-15T01:00",
      "2026-12-15T02:00",
      "2026-12-15T03:00",
      "2026-12-15T04:00",
      "2026-12-15T05:00",
    ]);
    expect(rows.map((r) => r.p_a)).toEqual([0.6, 0.6, 3, 3, 3]);
    expect(rows[0].t_a).toBe(1);
  });

  it("neúplný blok a chýbajúci model = null", () => {
    const rows = chartRows({ a }, ["a", "b"], "2026-12-15T05:00", 2, 3);
    expect(rows[0].p_a).toBe(3);
    expect(rows[1].p_a).toBeNull(); // 06–08 chýba
    expect(rows[1].t_a).toBeNull();
    expect(rows[0].t_b).toBeNull();
    expect(rows[0].p_b).toBeNull();
  });
});

describe("modelReach / currentHourKey", () => {
  it("posledná hodina s teplotou", () => {
    expect(modelReach(series("2026-12-15T00:00", [1, 2, 3], []))).toBe("2026-12-15T02:00");
    expect(modelReach(undefined)).toBeNull();
  });
  it("miestny čas Bratislavy", () => {
    expect(currentHourKey(new Date("2026-12-15T23:30:00Z"))).toBe("2026-12-16T00:00");
    expect(currentHourKey(new Date("2026-07-01T10:10:00Z"))).toBe("2026-07-01T12:00");
  });
});
