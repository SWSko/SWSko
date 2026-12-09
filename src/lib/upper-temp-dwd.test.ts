import { describe, expect, it } from "vitest";
import { parseWcsText } from "./upper-temp-dwd.server";

const SAMPLE = `Grid bounds: GeneralBounds[(-1.0, 10.0), (2.0, 12.0)]
Grid range: GridEnvelope2D[0..2, 0..1]
Contents:
Band 0:
1 2 3
4 5 NaN
`;

describe("DWD WCS text grid", () => {
  it("returns cell centres south → north and nulls for missing values", () => {
    const g = parseWcsText(SAMPLE);
    expect(g.lats).toEqual([10.5, 11.5]);
    expect(g.lons).toEqual([-0.5, 0.5, 1.5]);
    expect(g.values).toEqual([4, 5, null, 1, 2, 3]);
  });
});
