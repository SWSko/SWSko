import { describe, expect, it } from "vitest";
import { dropIncompleteStations, stationsToReview } from "./precip-check";

const st = (id: string, mm: number, i = 0) => ({ id, name: id, lat: 48.5 + i * 0.03, lon: 19, mm });

describe("kontrola 24 h úhrnov", () => {
  const stations = ["a", "b", "c", "d"].map((id) => st(id, 10));
  const hours = (missing: Record<string, number>) =>
    Array.from({ length: 24 }, (_, h) => {
      return new Set(["a", "b", "c", "d"].filter((id) => h >= (missing[id] ?? 0)));
    });

  it("vynechá stanicu bez viac než 2 hodín, 2 hodiny ešte znesie", () => {
    const r = dropIncompleteStations(stations, hours({ b: 2, c: 3 }));
    expect(r.stations.map((s) => s.id)).toEqual(["a", "b", "d"]);
    expect(r.dropped).toEqual([{ name: "c", missing: 3 }]);
    expect(r.checked).toBe(24);
  });
  it("neoverené a takmer prázdne hodiny nikoho nevyradia", () => {
    const r = dropIncompleteStations(stations, [
      ...Array.from({ length: 5 }, () => null),
      ...Array.from({ length: 5 }, () => new Set(["a"])),
      ...hours({}).slice(10),
    ]);
    expect(r.stations).toHaveLength(4);
    expect(r.checked).toBe(14);
  });
});

describe("stanice na kontrolu", () => {
  const around = [12, 13, 12, 14, 13, 12].map((mm, i) => st(`o${i}`, mm, i + 1));
  it("označí nízku aj vysokú hodnotu oproti okoliu", () => {
    expect(stationsToReview([st("x", 2.6), ...around]).map((s) => s.id)).toEqual(["x"]);
    expect(stationsToReview([st("x", 75), ...around])[0]).toMatchObject({ id: "x", around: 12.5 });
  });
  it("bežný rozdiel, slabé zrážky ani málo susedov neoznačí", () => {
    expect(stationsToReview([st("x", 8.4), ...around])).toEqual([]);
    expect(stationsToReview([st("x", 0), ...around.map((s) => ({ ...s, mm: 3 }))])).toEqual([]);
    expect(stationsToReview([st("x", 0), ...around.slice(0, 3)])).toEqual([]);
  });
});
