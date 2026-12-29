import { describe, expect, it } from "vitest";
import { authError, userError } from "./user-errors";

describe("userError", () => {
  it("nechá našu slovenskú vetu", () => {
    expect(userError(new Error("Hlásenie už neplatí."), "x")).toBe("Hlásenie už neplatí.");
  });
  it("technickú správu nahradí", () => {
    expect(userError(new Error("permission denied for table reports"), "Nepodarilo sa.")).toBe(
      "Nepodarilo sa.",
    );
    expect(userError(null, "Nepodarilo sa.")).toBe("Nepodarilo sa.");
  });
  it("zo zoznamu chýb formulára vyberie slovenskú vetu", () => {
    const zod = JSON.stringify([{ code: "too_small", message: "Meno musí mať aspoň 3 znaky." }]);
    expect(userError(new Error(zod), "x")).toBe("Meno musí mať aspoň 3 znaky.");
    expect(userError(new Error('[{"message":"Too small"}]'), "Nepodarilo sa.")).toBe(
      "Nepodarilo sa.",
    );
  });
  it("výpadok siete povie zrozumiteľne", () => {
    expect(userError(new TypeError("Failed to fetch"), "x")).toContain("internet");
  });
});

describe("authError", () => {
  it("preloží podľa kódu aj podľa textu", () => {
    expect(authError({ code: "invalid_credentials", message: "x" }, "f")).toContain("Nesprávny");
    expect(authError(new Error("Invalid login credentials"), "f")).toContain("Nesprávny");
    expect(authError(new Error("Email not confirmed"), "f")).toContain("potvrď");
  });
  it("neznámu chybu nahradí", () => {
    expect(authError(new Error("Something odd"), "Skús neskôr.")).toBe("Skús neskôr.");
  });
});
