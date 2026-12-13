import { describe, expect, it } from "vitest";
import { PRECIP_GROUPS, precipGroupOf } from "./precip-scale";

const label = (dbz: number) => PRECIP_GROUPS[precipGroupOf(dbz)]?.labelKey;

describe("zjednodušená stupnica zrážok", () => {
  it("delí odrazivosť na slabé, mierne a výdatné zrážky", () => {
    expect(precipGroupOf(11)).toBe(-1);
    expect(label(12)).toBe("map.precip.light");
    expect(label(24.9)).toBe("map.precip.light");
    expect(label(25)).toBe("map.precip.moderate");
    expect(label(35)).toBe("map.precip.heavy");
    expect(label(59.9)).toBe("map.precip.heavy");
  });

  it("riziko krúp uvádza až pri fialovej (od 60 dBZ)", () => {
    expect(label(60)).toBe("map.precip.heavyHail");
    expect(label(70)).toBe("map.precip.heavyHail");
  });
});
