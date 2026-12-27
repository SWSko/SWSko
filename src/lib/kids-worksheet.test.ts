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

  it("každá téma má 10 otázok (toľko sľubuje web)", async () => {
    const { getQuiz } = await import("@/lib/kids-quiz");
    for (const t of KIDS_TOPICS) expect(getQuiz(t.slug), t.slug).toHaveLength(10);
  });

  it("A, B aj C sú správne približne rovnako často", async () => {
    const { ALL_KIDS_QUESTIONS } = await import("@/lib/kids-quiz");
    for (const at of [0, 1, 2]) {
      const share =
        ALL_KIDS_QUESTIONS.filter((q) => q.correct === at).length / ALL_KIDS_QUESTIONS.length;
      expect(share, "ABC"[at]).toBeGreaterThan(0.28);
      expect(share, "ABC"[at]).toBeLessThan(0.39);
    }
  });

  it("premiešanie nezmení, ktorá odpoveď je správna", async () => {
    const { getQuiz } = await import("@/lib/kids-quiz");
    const q = getQuiz("burka")[0];
    expect(q.options[q.correct]).toBe("Lebo zvuk je pomalší ako svetlo");
  });

  it("náhodný výber dá žiadaný počet rôznych otázok", async () => {
    const { ALL_KIDS_QUESTIONS, pickQuestions } = await import("@/lib/kids-quiz");
    const a = pickQuestions(ALL_KIDS_QUESTIONS, 10, 1);
    expect(new Set(a.map((q) => q.q)).size).toBe(10);
    expect(pickQuestions(ALL_KIDS_QUESTIONS, 10, 1)).toEqual(a);
    expect(pickQuestions(ALL_KIDS_QUESTIONS, 10, 2)).not.toEqual(a);
    // 100 po sebe idúcich čísel nesmie začínať stále tými istými otázkami
    const first = Array.from(
      { length: 100 },
      (_, i) => pickQuestions(ALL_KIDS_QUESTIONS, 10, 1_800_000_000_000 + i)[0].q,
    );
    expect(new Set(first).size).toBeGreaterThan(50);
  });
});

describe("galérie pre deti", () => {
  it("každá položka má svoj obrázok", async () => {
    const { KIDS_PICTURES } = await import("@/components/kids/KidsArt");
    for (const t of KIDS_TOPICS)
      for (const g of t.gallery?.items ?? []) expect(KIDS_PICTURES, g.id).toContain(g.id);
  });
});
