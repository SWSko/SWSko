import { describe, expect, it } from "vitest";
import { estimateSnowLine } from "./snow-elevation";

describe("estimateSnowLine", () => {
  it("nájde hranicu, nad ktorou má sneh aspoň 80 % hlásení", () => {
    const pts = [
      { depth: 0, elevation: 150 },
      { depth: 0, elevation: 220 },
      { depth: 2, elevation: 300 },
      { depth: 0, elevation: 380 },
      { depth: 5, elevation: 450 },
      { depth: 10, elevation: 600 },
      { depth: 20, elevation: 800 },
      { depth: 30, elevation: 1000 },
    ];
    expect(estimateSnowLine(pts)).toBe(300);
  });
  it("menej ako 5 hlásení s výškou nedáva odhad", () => {
    expect(
      estimateSnowLine([
        { depth: 5, elevation: 400 },
        { depth: 5, elevation: 500 },
        { depth: 5, elevation: null },
      ]),
    ).toBeNull();
  });
  it("bez snehu nikde nedáva odhad", () => {
    expect(
      estimateSnowLine([100, 200, 300, 400, 500].map((elevation) => ({ depth: 0, elevation }))),
    ).toBeNull();
  });
});
