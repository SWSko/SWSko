import { describe, expect, it } from "vitest";
import { warningPushPlan } from "./district-warnings-push.server";
import { freshForAlert } from "./wind-constants";
import { isMountainStation } from "./shmu-stations";
import type { DistrictWarnings } from "./district-warnings";

const w = (published: boolean, districts: Record<string, number>): DistrictWarnings => ({
  published,
  valid_from: null,
  valid_to: null,
  note: "",
  updated_at: null,
  layers: { burky: { labels: [], districts } },
});

describe("Upozornenia SWS – kedy push", () => {
  it("nový okres aj zvýšený stupeň upozorní, nezmenený nie", () => {
    const plan = warningPushPlan(
      w(true, { Žilina: 1, Bytča: 1 }),
      w(true, { Žilina: 3, Bytča: 1, Senica: 1 }),
      "burky",
    );
    expect(plan?.added.sort()).toEqual(["Senica", "Žilina"]);
    expect(plan?.severe).toBe(true);
  });
  it("zníženie stupňa ani nezmenená mapa push nepošle", () => {
    expect(warningPushPlan(w(true, { Žilina: 3 }), w(true, { Žilina: 1 }), "burky")).toBeNull();
    expect(warningPushPlan(w(true, { Žilina: 2 }), w(true, { Žilina: 2 }), "burky")).toBeNull();
  });
  it("nízky stupeň neprejde tichými hodinami, nezverejnená mapa nič", () => {
    expect(warningPushPlan(null, w(true, { Žilina: 1 }), "burky")?.severe).toBe(false);
    expect(warningPushPlan(null, w(false, { Žilina: 3 }), "burky")).toBeNull();
  });
  it("prvé zverejnenie upozorní všetky okresy", () => {
    expect(
      warningPushPlan(w(false, { Žilina: 1 }), w(true, { Žilina: 1 }), "burky")?.added,
    ).toEqual(["Žilina"]);
  });
});

describe("vietor – zdroj upozornenia", () => {
  it("horské stanice neupozorňujú dolinu", () => {
    expect(isMountainStation("Chopok")).toBe(true);
    expect(isMountainStation("Lomnický Štít")).toBe(true);
    expect(isMountainStation("Kojšovská hoľa")).toBe(true);
    expect(isMountainStation("Žilina")).toBe(false);
  });
  it("staré meranie (výpadok zdroja) push nespustí", () => {
    const now = Date.parse("2026-12-08T12:00:00Z");
    expect(freshForAlert("2026-12-08T11:40:00Z", now)).toBe(true);
    expect(freshForAlert("2026-12-08T09:00:00Z", now)).toBe(false);
    expect(freshForAlert("nezmysel", now)).toBe(false);
  });
});
