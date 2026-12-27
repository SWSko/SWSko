import { describe, expect, it } from "vitest";
import { periodText, reportsInPeriod } from "./report-period";

describe("obdobie hlásení", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  const at = (h: number) => ({ created_at: new Date(now - h * 3_600_000).toISOString() });

  it("vyberie len hlásenia z posledných N hodín", () => {
    const list = [at(0.5), at(3), at(4), at(11), at(13)];
    expect([3, 6, 12].map((h) => reportsInPeriod(list, h, now).length)).toEqual([2, 3, 4]);
  });

  it("skloňuje", () => {
    expect([0, 3, 6, 12].map((h) => periodText(h as 0 | 3 | 6 | 12))).toEqual([
      "za posledných 45 minút",
      "za posledné 3 hodiny",
      "za posledných 6 hodín",
      "za posledných 12 hodín",
    ]);
  });
});
