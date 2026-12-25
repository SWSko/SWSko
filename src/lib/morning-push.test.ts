import { describe, expect, it } from "vitest";
import { morningMessage, warningsFor, type MorningDay } from "./morning-push";
import { EMPTY_DISTRICT_WARNINGS, type DistrictWarnings } from "./district-warnings";

const day = (d: Partial<MorningDay> = {}): MorningDay => ({
  tmax: 4.4,
  tmin: -3.2,
  precip: 0,
  snow: 0,
  snowShare: 0,
  frz: 0,
  gust: 20,
  cape: 0,
  ...d,
});

describe("ranný súhrn", () => {
  it("pokojný deň", () => {
    expect(morningMessage("Žilina", day(), [])).toEqual({
      title: "Žilina dnes: −3 až 4 °C",
      body: "Bez zrážok. Bez výrazného rizika.",
    });
  });
  it("sneh, vietor a riziko z modelu", () => {
    const m = morningMessage(
      "Poprad",
      day({ tmin: -0.3, precip: 12, snow: 14, snowShare: 1, gust: 58 }),
      [],
    );
    expect(m.title).toBe("Poprad dnes: 0 až 4 °C");
    expect(m.body).toBe(
      "Sneženie, okolo 14 cm, nárazy vetra do 58 km/h. Riziko dňa: výdatné sneženie.",
    );
  });
  it("vydané upozornenie má prednosť a platí len pre svoj okres a deň", () => {
    const w: DistrictWarnings = {
      ...EMPTY_DISTRICT_WARNINGS,
      published: true,
      valid_from: "2026-12-25T06:00:00Z",
      valid_to: "2026-12-25T20:00:00Z",
      layers: { sneh: { labels: ["5–10 cm", "10–20 cm"], districts: { Poprad: 2 } } },
    };
    const list = warningsFor(w, "Poprad", "2026-12-25");
    expect(list).toHaveLength(1);
    expect(list[0]).toContain("10–20 cm");
    expect(warningsFor(w, "Žilina", "2026-12-25")).toEqual([]);
    expect(warningsFor(w, "Poprad", "2026-12-26")).toEqual([]);
    expect(morningMessage("Poprad", day(), list).body).toContain("Upozornenie SWS:");
  });
});
