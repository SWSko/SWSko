import { describe, expect, it } from "vitest";
import { targetOkresy } from "./push-targeting.server";

describe("cielenie upozornení podľa miest", () => {
  it("obľúbené miesta na Slovensku zahŕňajú aj susedné okresy", () => {
    const okresy = targetOkresy("Bratislava I", ["Bytča", "Poprad"], "SK");
    // domov
    expect(okresy).toContain("bratislava i");
    // obľúbené miesto + jeho susedia
    for (const o of ["bytca", "povazska bystrica", "cadca", "zilina"]) expect(okresy).toContain(o);
    expect(okresy).toContain("poprad");
    expect(okresy).toContain("kezmarok");
  });
  it("bez domova stačia obľúbené miesta", () => {
    expect(targetOkresy("", ["Bytča"], "SK")).toContain("zilina");
  });
  it("mimo Slovenska bez susedov", () => {
    expect(targetOkresy("", ["Brno-město"], "CZ")).toEqual(["brno-mesto"]);
  });
});
