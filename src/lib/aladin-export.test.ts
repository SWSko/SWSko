import { describe, expect, it } from "vitest";
import { barTicks, legendColor } from "./aladin-export";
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
    expect(barTicks(t850).at(-1)!.pos).toBe(1);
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
    expect(ticks[6]!.pos).toBeCloseTo(30 / 70);
  });

  it("farba s priehľadnosťou", () => {
    expect(legendColor("#ff000080")).toBe(`rgba(255,0,0,${0x80 / 255})`);
    expect(legendColor("#00ff00")).toBe("#00ff00");
  });
});
