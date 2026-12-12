import { describe, expect, it } from "vitest";
import { districtList } from "./district-lookup";
import { filterDistricts, nearestDistrict } from "./district-search";

describe("hľadanie okresu", () => {
  const sk = districtList("SK");

  it("nájde okres bez diakritiky a podľa začiatku slova", () => {
    expect(filterDistricts(sk, "piest").map((d) => d.name)).toEqual(["Piešťany"]);
    expect(filterDistricts(sk, "ves").map((d) => d.name)).toContain("Spišská Nová Ves");
  });

  it("prázdne hľadanie vráti celý zoznam", () => {
    expect(filterDistricts(sk, "  ")).toHaveLength(sk.length);
  });

  it("poloha v Piešťanoch vyberie okres Piešťany", () => {
    const hit = nearestDistrict("SK", 48.59, 17.83);
    expect(hit?.name).toBe("Piešťany");
    expect(hit!.km).toBeLessThan(5);
  });
});
