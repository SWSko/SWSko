import { describe, expect, it } from "vitest";
import { needsWelcome } from "./after-login";

describe("needsWelcome", () => {
  const now = Date.parse("2026-12-29T12:00:00Z");
  it("nový účet bez okresu ide na uvítanie", () => {
    expect(needsWelcome("2026-12-29T11:00:00Z", null, now)).toBe(true);
  });
  it("s okresom alebo starý účet nie", () => {
    expect(needsWelcome("2026-12-29T11:00:00Z", "Poprad", now)).toBe(false);
    expect(needsWelcome("2026-10-01T00:00:00Z", null, now)).toBe(false);
  });
});
