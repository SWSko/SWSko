import { describe, expect, it } from "vitest";
import { barTicks, exportGeometry, legendColor, modelFormatGeometry } from "./aladin-export";
import type { AladinLayer } from "./aladin";

const t850: AladinLayer = {
  label: "Teplota v hladine 850 hPa",
  unit: "°C",
  kind: "classes",
  hours: [],
  legend: Array.from({ length: 30 }, (_, i) => ({ v: i === 0 ? -99 : -30 + 2 * i, c: "#000000" })),
  style: "bar",
  range: [-30, 30],
};

describe("aladin-export", () => {
  it("keeps the original selected map ratio inside the branded output", () => {
    const g = modelFormatGeometry(1045, 610, "original");
    expect(g.W).toBe(1200);
    expect(g.width / g.height).toBeCloseTo(1045 / 610);
    expect(g.y).toBeGreaterThanOrEqual(196);
  });
  it("fits the full map and legend into Facebook 1200 × 1200 without stretching", () => {
    const g = modelFormatGeometry(1045, 610, "fb");
    expect([g.W, g.H]).toEqual([1200, 1200]);
    expect(g.width / g.height).toBeCloseTo(1045 / 610);
    expect(g.width).toBe(1104);
    expect(g.y).toBeGreaterThan(0);
  });
  it("fits the full regional map into Story 1080 × 1920 without cropping", () => {
    const g = modelFormatGeometry(1811, 1313, "story");
    expect([g.W, g.H]).toEqual([1080, 1920]);
    expect(g.width / g.height).toBeCloseTo(1811 / 1313);
    expect(g.width).toBeCloseTo(993.6);
    expect(g.y + g.height).toBeLessThan(1920);
  });
  const europe: [[number, number], [number, number]] = [
    [30, -15],
    [65, 40],
  ];

  it("Slovensko exports only the selected bounds, retaining model coordinates", () => {
    const g = exportGeometry(europe, [
      [47.73, 16.83],
      [49.61, 22.57],
    ]);
    expect(g.W).toBe(Math.round(g.X(22.57) - g.X(16.83)));
    expect(g.H).toBe(Math.round(g.Y(47.73) - g.Y(49.61)));
    expect(g.frame.x).toBeCloseTo(g.X(-15) - g.X(16.83));
    expect(g.frame.y).toBeCloseTo(g.Y(65) - g.Y(49.61));
    expect(g.frame.width).toBeGreaterThan(g.W);
  });

  it("Slovensko a okolie exports the supplied regional view, not Europe", () => {
    const g = exportGeometry(europe, [
      [46.15, 13.75],
      [50.6, 23.7],
    ]);
    expect(g.W).toBe(Math.round(g.X(23.7) - g.X(13.75)));
    expect(g.H).toBe(Math.round(g.Y(46.15) - g.Y(50.6)));
    expect(g.frame.height).toBeGreaterThan(g.H);
  });

  it("Európa keeps the full model domain", () => {
    const g = exportGeometry(europe, europe);
    expect(g.frame.x).toBe(0);
    expect(g.frame.y).toBe(0);
    expect(Math.round(g.frame.width)).toBe(g.W);
    expect(Math.round(g.frame.height)).toBe(g.H);
  });

  it("popisy stupnice po 6 °C od −30 do 30", () => {
    expect(barTicks(t850).map((t) => t.label)).toEqual([
      "−30",
      "−24",
      "−18",
      "−12",
      "−6",
      "0",
      "6",
      "12",
      "18",
      "24",
      "30",
    ]);
    expect(barTicks(t850).at(-1)?.pos).toBe(1);
  });

  it("pásy po 1 °C s krokom popisov 5 °C", () => {
    const t2: AladinLayer = {
      ...t850,
      legend: Array.from({ length: 70 }, (_, i) => ({ v: i === 0 ? -99 : -30 + i, c: "#000000" })),
      range: [-30, 40],
      tick: 5,
    };
    const ticks = barTicks(t2);
    expect(ticks.map((t) => t.label)).toEqual([
      "−30",
      "−25",
      "−20",
      "−15",
      "−10",
      "−5",
      "0",
      "5",
      "10",
      "15",
      "20",
      "25",
      "30",
      "35",
      "40",
    ]);
    expect(ticks[6]?.pos).toBeCloseTo(30 / 70);
  });

  it("tlak: popisy po 10 hPa aj pri staršom manifeste s nesediacim range", () => {
    const pmsl: AladinLayer = {
      label: "Tlak",
      unit: "hPa",
      kind: "classes",
      hours: [],
      legend: [-999, ...Array.from({ length: 14 }, (_, i) => 980 + i * 5)].map((v) => ({
        v,
        c: "#000000",
      })),
      style: "bar",
      range: [975, 1045],
      tick: 10,
    };
    const ticks = barTicks(pmsl);
    expect(ticks.map((t) => t.label)).toEqual([
      "980",
      "990",
      "1000",
      "1010",
      "1020",
      "1030",
      "1040",
    ]);
    expect(ticks[0]?.pos).toBeCloseTo(1 / 15);
  });

  it("farba s priehľadnosťou", () => {
    expect(legendColor("#ff000080")).toBe(`rgba(255,0,0,${0x80 / 255})`);
    expect(legendColor("#00ff00")).toBe("#00ff00");
  });
});
