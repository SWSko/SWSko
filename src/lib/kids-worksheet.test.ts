import { describe, expect, it } from "vitest";
import { KIDS_TOPICS } from "@/lib/kids-content";
import { WORKSHEET_STATEMENTS } from "@/lib/kids-worksheet";

describe("pracovné listy pre deti", () => {
  it("každá téma má správne aj nesprávne tvrdenia", () => {
    for (const t of KIDS_TOPICS) {
      const list = WORKSHEET_STATEMENTS[t.slug] ?? [];
      expect(list.length, t.slug).toBeGreaterThanOrEqual(4);
      expect(
        list.some((s) => s.ok),
        t.slug,
      ).toBe(true);
      expect(
        list.some((s) => !s.ok),
        t.slug,
      ).toBe(true);
    }
  });

  it("nesprávne tvrdenia nie sú zákazy (tie by boli správnou radou)", () => {
    for (const list of Object.values(WORKSHEET_STATEMENTS)) {
      for (const s of list.filter((x) => !x.ok)) {
        expect(s.text, s.text).not.toMatch(/^(Ne[a-zčďľňšťžáéíóúýô]|Nikdy)/);
      }
    }
  });
});

describe("kvízy pre deti", () => {
  it("správna odpoveď nie je v téme stále na rovnakom mieste", async () => {
    const { KIDS_QUIZ } = await import("@/lib/kids-quiz");
    for (const [slug, list] of Object.entries(KIDS_QUIZ)) {
      const positions = new Set(list.map((q) => q.correct));
      expect(positions.size, slug).toBeGreaterThan(1);
      for (const q of list) expect(q.options[q.correct], q.q).toBeTruthy();
    }
  });
});
