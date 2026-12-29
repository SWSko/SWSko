import { describe, expect, it } from "vitest";
import { searchWords } from "./search.functions";

describe("searchWords", () => {
  it("čiarky a zátvorky nerozbijú dopyt", () => {
    expect(searchWords("sneh, vietor")).toEqual(["sneh", "vietor"]);
    expect(searchWords('(krupy) "100%"')).toEqual(["krupy", "100"]);
  });
  it("jednopísmenové slová vynechá, ak je čo hľadať", () => {
    expect(searchWords("sneh v Tatrách")).toEqual(["sneh", "Tatrách"]);
    expect(searchWords(" , ")).toEqual([]);
  });
});
