import { describe, expect, it } from "vitest";
import { stormFlashMessage } from "./lightning.server";

describe("stormFlashMessage", () => {
  it("jedna búrka – miesto a počet výbojov", () => {
    expect(stormFlashMessage([{ place: "Martin", count: 40 }])).toBe(
      "Búrka — Martin, 40 výbojov za posledných 15 minút.",
    );
  });

  it("viac búrok – jedna správa, najsilnejšie prvé", () => {
    expect(
      stormFlashMessage([
        { place: "Žilina", count: 30 },
        { place: "Martin (okres Martin)", count: 50 },
      ]),
    ).toBe("Búrky — Martin, Žilina, spolu 80 výbojov za posledných 15 minút.");
  });

  it("viac ako 4 miesta – zvyšok ako počet", () => {
    const items = ["A", "B", "C", "D", "E", "F"].map((place, i) => ({ place, count: 60 - i }));
    expect(stormFlashMessage(items)).toContain("A, B, C, D a ďalšie (2)");
  });
});
