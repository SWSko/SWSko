import { describe, expect, it } from "vitest";
import { neighborKey, reduceToMsl, shmuAltitude, stationMsl } from "@/lib/pressure-msl";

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

describe("stationMsl", () => {
  const base = { id: "x", name: "x", temp: 2, obsTime: "", lat: 48, lon: 18 };
  it("poľský tlak (IMGW) berie bez prepočtu", () => {
    expect(stationMsl({ ...base, source: "IMGW", alt: 362, pressure: 1023.2 })).toBe(1023.2);
  });
  it("rakúsky tlak na stanici prepočíta z oficiálnej výšky", () => {
    const msl = stationMsl({ ...base, source: "GeoSphere", alt: 454, pressure: 968.1 })!;
    expect(msl).toBeGreaterThan(1018);
    expect(msl).toBeLessThan(1028);
  });
  it("vytvorí kľúč susednej stanice, pre SR null", () => {
    expect(neighborKey({ id: "11369", source: "GeoSphere" })).toBe("AT:11369");
    expect(neighborKey({ id: "shmu-1", source: "SHMÚ" })).toBeNull();
  });
});
