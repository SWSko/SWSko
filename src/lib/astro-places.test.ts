import { describe, expect, it } from "vitest";
import {
  OKRES_SKY_PLACES,
  SKY_PLACES,
  findPlaceByOkres,
  findSkyPlace,
  nearestOkresName,
} from "./astro";

describe("astronómia – miesta", () => {
  it("okres z profilu nájde presný okres aj bez diakritiky", () => {
    expect(findPlaceByOkres("Piešťany").id).toBe("okres:Piešťany");
    expect(findPlaceByOkres("piestany").id).toBe("okres:Piešťany");
    expect(findPlaceByOkres("Neexistuje").id).toBe(SKY_PLACES[0]!.id);
    expect(findPlaceByOkres(null).id).toBe(SKY_PLACES[0]!.id);
  });

  it("obsahuje všetky okresy a nájde ich podľa id", () => {
    expect(OKRES_SKY_PLACES.length).toBe(79);
    expect(findSkyPlace("okres:Michalovce")?.name).toBe("okres Michalovce");
    expect(findSkyPlace("ke")?.name).toBe("Košice");
  });

  it("najbližší okres k polohe, mimo Slovenska nič", () => {
    expect(nearestOkresName(48.59, 17.83)).toBe("Piešťany");
    expect(nearestOkresName(52.2, 21.0)).toBeNull();
  });
});
