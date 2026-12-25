import { describe, expect, it } from "vitest";
import { appearanceOf, isSkin } from "./skins";

describe("vzhľad webu", () => {
  it("bez voľby platí Polárna žiara, inak uložená voľba", () => {
    expect(appearanceOf(null, null)).toBe("aurora");
    expect(appearanceOf("system", null)).toBe("system");
    expect(appearanceOf("dark", null)).toBe("dark");
    expect(appearanceOf("light", null)).toBe("light");
  });
  it("vzhľad platí v tmavom režime, vo svetlom len čaká", () => {
    expect(appearanceOf("dark", "neon")).toBe("neon");
    expect(appearanceOf("light", "aurora")).toBe("light");
  });
  it("neznámu hodnotu z prehliadača neprijme", () => {
    expect(isSkin("aurora")).toBe(true);
    expect(isSkin("ruzova")).toBe(false);
  });
});
