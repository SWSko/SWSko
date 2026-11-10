import { describe, expect, it } from "vitest";
import {
  PRECIP_BANDS,
  precipBandLabel,
  precipColor,
  precipTextColor,
} from "@/lib/precip-bands";

describe("farebná stupnica úhrnov v sťahovaných obrázkoch", () => {
  it("má schválené pásma 0–5, 5–15, 15–30, 30–50 mm", () => {
    expect(PRECIP_BANDS.map(precipBandLabel)).toEqual([
      "0–5 mm",
      "5–15 mm",
      "15–30 mm",
      "30–50 mm",
      "nad 50 mm",
    ]);
  });

  it("priraďuje hranice k nižšiemu pásmu", () => {
    expect(precipColor(0)).toBe("#164500");
    expect(precipColor(5)).toBe("#164500");
    expect(precipColor(5.1)).toBe("#90ee90");
    expect(precipColor(15)).toBe("#90ee90");
    expect(precipColor(15.1)).toBe("#87ceeb");
    expect(precipColor(30)).toBe("#87ceeb");
    expect(precipColor(30.1)).toBe("#0000ff");
    expect(precipColor(50)).toBe("#0000ff");
    expect(precipColor(50.1)).toBe("#00008b");
    expect(precipColor(180)).toBe("#00008b");
  });

  it("nepoužíva na svetlých pásmach biely text", () => {
    expect(precipTextColor(3)).toBe("#ffffff");
    expect(precipTextColor(8)).toBe("#90ee90");
    expect(precipTextColor(22)).toBe("#87ceeb");
    expect(precipTextColor(40)).toBe("#ffffff");
    expect(precipTextColor(90)).toBe("#ffffff");
  });
});
