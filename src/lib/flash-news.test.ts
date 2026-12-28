import { describe, expect, it } from "vitest";
import { withArticleTitles, withForecastTitles, type FlashNews } from "./flash-news.functions";
import { stormFlashMessage } from "./lightning.server";

describe("withForecastTitles", () => {
  const id = "eae93519-a0b3-493a-8ec9-a725c3e035fb";
  const flash = (over: Partial<FlashNews>): FlashNews => ({
    id: "1",
    message: "Predpoveď na nedeľu 29. 12. 2026",
    severity: "info",
    source: "forecast",
    is_active: true,
    author_name: null,
    published_at: "2026-12-28T18:59:00Z",
    expires_at: null,
    link: `/predpovede/${id}`,
    country: "SK",
    ...over,
  });

  it("po oprave nadpisu ukáže aktuálny nadpis predpovede", () => {
    const title = "Predpoveď na utorok 29. 12. 2026";
    expect(withForecastTitles([flash({})], [{ id, title }])[0]?.message).toBe(title);
  });

  it("vynechá správu o zmazanej alebo skrytej predpovedi", () => {
    expect(withForecastTitles([flash({})], [])).toEqual([]);
  });

  it("ostatné správy nechá tak", () => {
    const other = [
      flash({ source: "manual", link: null }),
      flash({ source: "article", link: "/aktuality/x" }),
      flash({ link: "/cz/predpoved" }),
    ];
    expect(withForecastTitles(other, [])).toEqual(other);
  });
});

describe("withArticleTitles", () => {
  const news: FlashNews = {
    id: "1",
    message: "Starý nadpis",
    severity: "info",
    source: "article",
    is_active: true,
    author_name: null,
    published_at: "2026-12-28T18:59:00Z",
    expires_at: null,
    link: "/aktuality/obdobie-dni-2212---27122026",
    country: "SK",
  };

  it("ukáže aktuálny nadpis aktuality a stiahnutú vynechá", () => {
    const slug = "obdobie-dni-2212---27122026";
    expect(withArticleTitles([news], [{ slug, title: "Nový" }])[0]?.message).toBe("Nový");
    expect(withArticleTitles([news], [])).toEqual([]);
    expect(withArticleTitles([{ ...news, source: "manual" }], [])).toHaveLength(1);
  });
});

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
