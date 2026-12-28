import { describe, expect, it } from "vitest";
import { isReservedName, ownPhotoUrl, reportAuthorName } from "./report-input";
import { limitsFor } from "./rate-limit.server";

const id = "1f8aac8d-5e4c-4ce2-81fd-670b03be5283";

describe("ownPhotoUrl", () => {
  it("prijme len fotku z nášho webu a dá jej aktuálnu doménu", () => {
    expect(
      ownPhotoUrl(`https://nahlad.example/api/public/report-photo/${id}.jpg`, "https://swsko.sk"),
    ).toBe(`https://swsko.sk/api/public/report-photo/${id}.jpg`);
    expect(ownPhotoUrl("https://zle.example/obrazok.jpg", "https://swsko.sk")).toBeNull();
    expect(ownPhotoUrl("nezmysel", "https://swsko.sk")).toBeNull();
    expect(ownPhotoUrl("", "https://swsko.sk")).toBeNull();
  });
});

describe("reportAuthorName", () => {
  it("bežný používateľ má vždy meno z profilu", () => {
    expect(reportAuthorName(false, "SWS", { display_name: "Peter" })).toBe("Peter");
    expect(reportAuthorName(false, "Jano", { display_name: " ", username: "peto" })).toBe("peto");
  });
  it("vyhradené meno z profilu sa nepoužije, tím ho použiť môže", () => {
    expect(isReservedName("S.W.S.")).toBe(true);
    expect(isReservedName("SHMÚ")).toBe(true);
    expect(reportAuthorName(false, null, { display_name: "SWS" })).toBeNull();
    expect(reportAuthorName(true, "SWS", { display_name: "Peter" })).toBe("SWS");
  });
});

describe("limitsFor", () => {
  it("neprihlásený má limit na adresu aj spoločný strop", () => {
    expect(limitsFor("report", { visitor: "x" }).map((l) => l.key)).toEqual([
      "report:ip:x",
      "report:anon",
    ]);
    expect(limitsFor("photo", { userId: "u" })).toHaveLength(1);
  });
});
