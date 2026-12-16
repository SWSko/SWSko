import { describe, expect, it } from "vitest";
import {
  PRECIP_BANDS,
  precipBandLabel,
  precipColor,
  precipTextColor,
  customPrecipBands,
} from "@/lib/precip-bands";

describe("farebná stupnica úhrnov v sťahovaných obrázkoch", () => {
  it("vlastné hranice upravia farby aj legendu bez zmeny pôvodnej stupnice", () => {
    const bands = customPrecipBands([3, 7, 20, 40, 60, 90]);
    if (!bands) throw new Error("Platné hranice boli odmietnuté");
    expect(bands.map(precipBandLabel)).toEqual([
      "0–3 mm",
      "3–7 mm",
      "7–20 mm",
      "20–40 mm",
      "40–60 mm",
      "60–90 mm",
      "nad 90 mm",
    ]);
    expect(precipColor(3, bands)).toBe("#164500");
    expect(precipColor(3.1, bands)).toBe("#00ff00");
    expect(precipColor(7, bands)).toBe("#00ff00");
    expect(precipColor(7.1, bands)).toBe("#00ffff");
    expect(precipColor(20, bands)).toBe("#00ffff");
    expect(precipColor(20.1, bands)).toBe("#0000ff");
    expect(precipColor(40.1, bands)).toBe("#ff00ff");
    expect(precipColor(60.1, bands)).toBe("#ff0000");
    expect(precipColor(90.1, bands)).toBe("#800000");
    expect(precipTextColor(8, bands)).toBe("#00ffff");
    expect(PRECIP_BANDS.map((b) => b.to)).toEqual([5, 15, 30, 50, 75, 100, Infinity]);
  });

  it("odmietne chýbajúce, záporné, rovnaké a klesajúce hranice", () => {
    for (const limits of [
      [5, 15, 30, 50],
      [0, 15, 30, 50, 75, 100],
      [-1, 15, 30, 50, 75, 100],
      [5, 5, 30, 50, 75, 100],
      [15, 5, 30, 50, 75, 100],
      [5, NaN, 30, 50, 75, 100],
      [5, 15, 30, 50, 75, Infinity],
    ]) {
      expect(customPrecipBands(limits)).toBeNull();
    }
  });
  it("má sedem schválených pásiem podľa predlohy", () => {
    expect(PRECIP_BANDS.map(precipBandLabel)).toEqual([
      "0–5 mm",
      "5–15 mm",
      "15–30 mm",
      "30–50 mm",
      "50–75 mm",
      "75–100 mm",
      "nad 100 mm",
    ]);
  });

  it("priraďuje hranice k nižšiemu pásmu", () => {
    expect(precipColor(0)).toBe("#164500");
    expect(precipColor(5)).toBe("#164500");
    expect(precipColor(5.1)).toBe("#00ff00");
    expect(precipColor(15)).toBe("#00ff00");
    expect(precipColor(15.1)).toBe("#00ffff");
    expect(precipColor(30)).toBe("#00ffff");
    expect(precipColor(30.1)).toBe("#0000ff");
    expect(precipColor(50)).toBe("#0000ff");
    expect(precipColor(50.1)).toBe("#ff00ff");
    expect(precipColor(75)).toBe("#ff00ff");
    expect(precipColor(75.1)).toBe("#ff0000");
    expect(precipColor(100)).toBe("#ff0000");
    expect(precipColor(100.1)).toBe("#800000");
    expect(precipColor(180)).toBe("#800000");
  });

  it("nepoužíva na svetlých pásmach biely text", () => {
    expect(precipTextColor(3)).toBe("#ffffff");
    expect(precipTextColor(8)).toBe("#00ff00");
    expect(precipTextColor(22)).toBe("#00ffff");
    expect(precipTextColor(40)).toBe("#ffffff");
    expect(precipTextColor(90)).toBe("#ffffff");
  });
});
