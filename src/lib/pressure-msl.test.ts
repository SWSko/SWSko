import { describe, expect, it } from "vitest";
import { reduceToMsl, shmuAltitude } from "@/lib/pressure-msl";

describe("reduceToMsl", () => {
  it("na hladine mora nemení tlak", () => {
    expect(reduceToMsl(1013, 0, 15)).toBeCloseTo(1013, 5);
  });

  it("prepočíta stanicu vo výške ~700 m približne o 80 hPa", () => {
    const msl = reduceToMsl(935, 696, 5)!;
    expect(msl).toBeGreaterThan(1015);
    expect(msl).toBeLessThan(1022);
  });

  it("vysoké stanice a neznámu výšku vynechá", () => {
    expect(reduceToMsl(780, 1987, -5)).toBeNull();
    expect(reduceToMsl(1000, undefined, 5)).toBeNull();
  });

  it("nájde výšku stanice podľa id", () => {
    expect(shmuAltitude("shmu-11816")).toBeGreaterThan(100);
    expect(shmuAltitude("metar-LZIB")).toBeUndefined();
  });
});
