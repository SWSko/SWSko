import { describe, expect, it } from "vitest";
import { dbzColor, dbzStops } from "./dbz-colors";

describe("farby radaru podľa stupnice SHMÚ", () => {
  it("sedia s legendou SHMÚ na desiatkach dBZ", () => {
    // farby odčítané z legendy na webe SHMÚ
    const legend: Array<[number, [number, number, number]]> = [
      [0, [0, 72, 164]],
      [10, [0, 148, 104]],
      [20, [4, 244, 0]],
      [30, [240, 224, 0]],
      [40, [252, 152, 0]],
      [50, [244, 8, 0]],
      [60, [148, 20, 12]],
    ];
    for (const [dbz, rgb] of legend)
      dbzColor(dbz).forEach((v, i) => expect(Math.abs(v - rgb[i]!)).toBeLessThanOrEqual(12));
  });
  it("mimo rozsahu drží krajnú farbu", () => {
    expect(dbzColor(-20)).toEqual(dbzColor(0));
    expect(dbzColor(200)).toEqual(dbzColor(75.5));
  });
  it("zastávky pásu idú od 0 po 1", () => {
    const s = dbzStops(15, 25);
    expect(s.map((x) => x.at)).toEqual([0, 0.5, 1]);
  });
});
