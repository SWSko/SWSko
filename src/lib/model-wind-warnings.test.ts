import { describe, expect, it } from "vitest";
import {
  classifyOkresy,
  fetchIconEuGusts,
  gustLevel,
  samplePoints,
  type PointGust,
} from "./model-wind-warnings";

const p = (okres: string, elev: number, max: number): PointGust => ({
  okres,
  lat: 48,
  lon: 19,
  elev,
  max,
  at: "2026-12-18T12:00Z",
});

describe("model – vietor po okresoch", () => {
  it("stupne podľa nárazov", () => {
    expect(gustLevel(64)).toBe(0);
    expect(gustLevel(65)).toBe(1);
    expect(gustLevel(95)).toBe(2);
    expect(gustLevel(120)).toBe(3);
  });

  it("nížina vyfarbí okres bez poznámky, len hory s poznámkou", () => {
    const r = classifyOkresy([
      p("Senec", 130, 80),
      p("Poprad", 700, 40),
      p("Poprad", 1800, 115),
      p("Brezno", 500, 70),
      p("Brezno", 1500, 95),
      p("Nitra", 150, 40),
    ]);
    expect(r["Senec"]).toMatchObject({ level: 1, note: null, maxKmh: 80 });
    expect(r["Poprad"]).toMatchObject({ level: 3, note: "na horách" });
    expect(r["Brezno"]).toMatchObject({ level: 2, note: "na horách, nižšie polohy 1. stupeň" });
    expect(r["Nitra"]).toBeUndefined();
  });

  it('jeden veterný bod nevyfarbí okres, hrebeň 800+ m je „na horách"', () => {
    const r = classifyOkresy([
      p("Humenné", 488, 87),
      p("Humenné", 200, 42),
      p("Humenné", 150, 27),
      p("Humenné", 300, 19),
      p("Kežmarok", 849, 97),
      p("Kežmarok", 600, 49),
      p("Kežmarok", 650, 39),
      p("Trenčín", 500, 79),
      p("Trenčín", 450, 75),
      p("Trenčín", 300, 66),
      p("Trenčín", 250, 39),
    ]);
    expect(r["Humenné"]).toBeUndefined();
    expect(r["Kežmarok"]).toMatchObject({ level: 2, note: "na horách", maxKmh: 97 });
    expect(r["Trenčín"]).toMatchObject({ level: 1, note: null, maxKmh: 75 });
  });

  it("každý okres má aspoň jeden bod (aj malý)", () => {
    const sq = (name: string, x: number, y: number, s: number) => ({
      properties: { name },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [x, y],
            [x + s, y],
            [x + s, y + s],
            [x, y + s],
            [x, y],
          ],
        ],
      },
    });
    const pts = samplePoints([
      sq("Bratislava I", 17.1, 48.14, 0.02),
      sq("Senec", 17.3, 48.15, 0.3),
    ]);
    expect(pts.some((x) => x.okres === "Bratislava I")).toBe(true);
    expect(pts.filter((x) => x.okres === "Senec").length).toBeGreaterThan(4);
  });

  it("z odpovede Open-Meteo berie len časy v okne", async () => {
    const body = [
      {
        elevation: 300,
        hourly: { time: ["2026-12-18T10:00", "2026-12-18T14:00"], wind_gusts_10m: [100, 70] },
      },
    ];
    const fake = (async () => new Response(JSON.stringify(body))) as typeof fetch;
    const res = await fetchIconEuGusts(
      [{ okres: "Senec", lat: 48.2, lon: 17.4 }],
      new Date("2026-12-18T12:00Z"),
      new Date("2026-12-18T23:00Z"),
      fake,
    );
    expect(res[0]).toMatchObject({ max: 70, at: "2026-12-18T14:00Z", elev: 300 });
  });
});
