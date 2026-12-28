import { describe, expect, it } from "vitest";
import {
  hailClass,
  hailInputSchema,
  hailPeriod,
  hailWhen,
  layoutHailCards,
  parseHailSize,
  topHail,
  type HailReport,
} from "./hail";

const r = (size_cm: number, more: Partial<HailReport> = {}): HailReport => ({
  id: String(size_cm),
  place: "Poprad",
  okres: "Poprad",
  lat: 49.06,
  lon: 20.3,
  size_cm,
  observed_on: null,
  observed_time: null,
  author: null,
  photoUrl: null,
  ...more,
});

describe("krúpy", () => {
  it("číta veľkosť s čiarkou aj bodkou", () => {
    expect(parseHailSize("3,5")).toBe(3.5);
    expect(parseHailSize(" 4.25 ")).toBe(4.3);
    for (const bad of ["", "0", "abc", "-2", "3,5 cm", "30"]) expect(parseHailSize(bad)).toBeNull();
  });

  it("vyberie tri najväčšie a pri zhode skôr zadané", () => {
    const list = [r(2), r(5, { id: "a" }), r(1), r(5, { id: "b" }), r(3)];
    expect(topHail(list).map((x) => x.id)).toEqual(["a", "b", "3"]);
  });

  it("farba podľa hraníc", () => {
    expect([1.9, 2, 3.9, 4, 6].map((n) => hailClass(n).label)).toEqual([
      "do 2 cm",
      "2 až 3,9 cm",
      "2 až 3,9 cm",
      "4 až 5,9 cm",
      "6 cm a viac",
    ]);
  });

  it("dátum a čas sú nepovinné", () => {
    expect(hailWhen(r(1))).toBe("");
    expect(hailWhen(r(1, { observed_time: "17:30" }))).toBe("o 17:30");
    expect(hailWhen(r(1, { observed_on: "2027-07-05", observed_time: "17:30" }))).toBe(
      "5. 7. 2027 o 17:30",
    );
    expect(hailPeriod([r(1), r(2, { observed_on: "2027-07-05" })])).toBe("5. 7. 2027");
    const base = { place: "Poprad", lat: 49, lon: 20, size_cm: 3 };
    expect(hailInputSchema.parse({ ...base, author: "  " }).author).toBeNull();
    expect(() => hailInputSchema.parse({ ...base, observed_time: "25:00" })).toThrow();
  });

  it("kartičky z jedného miesta sa neprekrývajú a ostanú v mape", () => {
    const bounds = { x: 0, y: 0, w: 1100, h: 600 };
    const cards = Array.from({ length: 12 }, (_, i) => ({ x: 20 + i * 6, y: 15, w: 60, h: 80 }));
    const out = layoutHailCards(cards, bounds);
    out.forEach((a, i) => {
      expect(a.x >= 0 && a.y >= 0 && a.x <= 1040 && a.y <= 520).toBe(true);
      for (const b of out.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 80).toBe(true);
    });
  });
});
