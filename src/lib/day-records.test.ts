import { describe, expect, it } from "vitest";
import { strongestGust } from "./day-records";

const row = (gust: number | string | null, measured_at: string | null) => ({
  station_name: "Skalnaté Pleso",
  gust,
  measured_at,
});

describe("strongestGust", () => {
  it("vyberie špičku z minútových meraní, ktorú 10-minútová snímka nezachytila", () => {
    const best = strongestGust([
      row(41.1, "2027-01-01T21:00:00Z"),
      row("45.3", "2027-01-01T21:52:00Z"),
      row(41.7, "2027-01-01T21:28:00Z"),
    ]);
    expect(best).toEqual({
      name: "Skalnaté Pleso",
      value: 45.3,
      time: "2027-01-01T21:52:00Z",
    });
  });

  it("prázdne hodnoty preskočí a bez meraní vráti null", () => {
    expect(strongestGust([row(null, "2027-01-01T21:00:00Z"), row(50, null)])).toBeNull();
    expect(strongestGust([])).toBeNull();
  });
});
