import { describe, expect, it } from "vitest";
import {
  buildChartSeries,
  dewPoint,
  findStation,
  niceTicks,
  parsePromptLocally,
  resolveSpec,
  seriesStats,
  stationSeries,
  type AiChartRow,
} from "./ai-chart";

const row = (iso: string, p: Partial<AiChartRow>): AiChartRow => ({
  measured_at: iso,
  temp: null,
  wind: null,
  gust: null,
  pressure: null,
  humidity: null,
  rain: null,
  snow: null,
  ...p,
});

describe("ai-chart", () => {
  it("nájde stanicu bez diakritiky", () => {
    expect(findStation("chopok")?.id).toBe(11916);
    expect(findStation("lomnicky stit")?.id).toBe(11930);
    expect(findStation("xyz")).toBeNull();
  });

  it("rozbor zadania bez AI", () => {
    const s = parsePromptLocally(
      "vygenerovať obrázok z chodu teploty na Chopku za posledných 24 hodín?",
    );
    expect(s?.stations.map((x) => x.id)).toEqual([11916]);
    expect(s?.variable).toBe("temp");
    expect(s?.hours).toBe(24);
    const w = parsePromptLocally("nárazy vetra na Lomnickom štíte a Chopku za 12 h");
    expect(w?.variable).toBe("gust");
    expect(w?.hours).toBe(12);
    expect(w?.stations.map((x) => x.id).sort()).toEqual([11916, 11930]);
    expect(parsePromptLocally("teplota za 2 dni na Chopku")?.hours).toBe(48);
    expect(parsePromptLocally("zrážky v Bratislave")?.stations[0]?.name).toMatch(/^Bratislava/);
    expect(parsePromptLocally("teplota niekde")).toBeNull();
  });

  it("overí odpoveď AI", () => {
    const s = resolveSpec({
      stations: ["Chopok", "Chopok", "neznáma"],
      variable: "bad",
      hours: 500,
    });
    expect(s).toMatchObject({ stations: [{ id: 11916 }], variable: "temp", hours: 48 });
    expect(s?.title).toContain("Chopok");
    expect(resolveSpec({ stations: [] })).toBeNull();
  });

  it("rosný bod", () => {
    expect(dewPoint(20, 50)).toBeCloseTo(9.3, 1);
    expect(dewPoint(0, 100)).toBeCloseTo(0, 5);
  });

  it("rady: obdobie, vietor v km/h, zrážky po hodinách", () => {
    const end = Date.parse("2026-12-15T12:00:00Z");
    const rows = [
      row("2026-12-14T11:00:00Z", { temp: 1 }), // mimo 24 h
      row("2026-12-15T10:10:00Z", { temp: -2, wind: 10, gust: 20, rain: 0.2 }),
      row("2026-12-15T10:50:00Z", { temp: -3, rain: 0.3 }),
      row("2026-12-15T11:20:00Z", { temp: null, rain: 1 }),
    ];
    expect(stationSeries(rows, "temp", 24, end)[0]!.points.map((p) => p.v)).toEqual([-2, -3]);
    const wind = stationSeries(rows, "wind", 24, end);
    expect(wind[0]!.points[0]!.v).toBe(36);
    expect(wind[1]!.points[0]!.v).toBe(72);
    expect(stationSeries(rows, "rain", 24, end)[0]!.points).toEqual([
      { t: Date.parse("2026-12-15T11:00:00Z"), v: 0.5 },
      { t: Date.parse("2026-12-15T12:00:00Z"), v: 1 },
    ]);
  });

  it("popisy radov", () => {
    const end = Date.parse("2026-12-15T12:00:00Z");
    const one = buildChartSeries(
      { stations: [{ id: 1, name: "A" }], variable: "wind", hours: 24, title: "" },
      { 1: [] },
      end,
    );
    expect(one.map((s) => s.label)).toEqual(["priemerný vietor", "nárazy"]);
    const two = buildChartSeries(
      {
        stations: [
          { id: 1, name: "A" },
          { id: 2, name: "B" },
        ],
        variable: "temp",
        hours: 24,
        title: "",
      },
      {},
      end,
    );
    expect(two.map((s) => s.label)).toEqual(["A", "B"]);
    expect(two[0]!.color).not.toBe(two[1]!.color);
  });

  it("štatistika a os", () => {
    const st = seriesStats([
      { t: 1, v: 2 },
      { t: 2, v: -1 },
      { t: 3, v: 5 },
    ]);
    expect(st).toMatchObject({ min: { v: -1 }, max: { v: 5 }, last: { t: 3 }, sum: 6 });
    expect(seriesStats([])).toBeNull();
    expect(niceTicks(-3.2, 4.1)).toEqual([-4, -2, 0, 2, 4, 6]);
    expect(niceTicks(5, 5).length).toBeGreaterThan(1);
  });
});
