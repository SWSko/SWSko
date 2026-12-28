import { describe, expect, it } from "vitest";
import { DISTRICT_CENTERS } from "./district-centers";
import { buildCompare } from "./okres-compare.functions";
import { okresStation, stationsInOkres } from "./okres-stations";
import { isMountainStation } from "./shmu-stations";

describe("okresStation", () => {
  it("každý okres má stanicu, nikdy nie vrchol hory", () => {
    for (const { name } of DISTRICT_CENTERS) {
      const hit = okresStation(name);
      expect(hit, name).not.toBeNull();
      expect(isMountainStation(hit!.station.name), name).toBe(false);
      expect(hit!.km, name).toBeLessThan(45);
    }
    expect(okresStation("Neznámy")).toBeNull();
  });
  it("Poprad má svoju stanicu medzi stanicami okresu", () => {
    expect(stationsInOkres("Poprad").map((s) => s.name)).toContain("Poprad");
  });
});

describe("buildCompare", () => {
  it("prevedie náraz na km/h a spriemeruje extrémy", () => {
    const out = buildCompare(
      { today: "2026-12-29", yesterday: "2026-12-28" },
      [{ day: "2026-12-28", max_temp: "3.4", min_temp: -2, max_gust: 10, rain: 0 }],
      [
        { max_temp: 1, min_temp: -4 },
        { max_temp: 4, min_temp: null },
      ],
    );
    expect(out.today).toBeNull();
    expect(out.yesterday).toEqual({ max: 3.4, min: -2, gust: 36, rain: 0 });
    expect(out.average).toEqual({ max: 2.5, min: -4, days: 2 });
  });
});
