import { describe, expect, it } from "vitest";
import { articleDescription, articleImage, plainText } from "./article-image";
import { clampLines } from "./article-og.server";
import { parseContent, stripImageMarkers } from "./inline-images";

const VIDEO = "!video[Búrka nad Popradom](https://x.sk/inline/a.mp4?token=1)";

describe("video v aktualite", () => {
  it("značku videa a obrázka rozlíši, ostatný text nechá", () => {
    expect(parseContent(`Úvod\n\n${VIDEO}\n\n![](https://x.sk/b.jpg)\nKoniec`)).toEqual([
      { type: "text", text: "Úvod" },
      { type: "video", alt: "Búrka nad Popradom", url: "https://x.sk/inline/a.mp4?token=1" },
      { type: "image", alt: "", url: "https://x.sk/b.jpg" },
      { type: "text", text: "Koniec" },
    ]);
  });
  it("do popisov sa značka nedostane", () => {
    expect(stripImageMarkers(`Úvod\n\n${VIDEO}\n\nKoniec`)).toBe("Úvod\n\nKoniec");
  });
});

describe("automatický obrázok aktuality", () => {
  it("vlastný obrázok má prednosť", () => {
    expect(articleImage({ slug: "a", image_url: "https://x.sk/f.jpg" })).toBe("https://x.sk/f.jpg");
  });
  it("bez obrázka dá adresu, ktorá sa mení úpravou článku", () => {
    const url = (updated_at: string) => articleImage({ slug: "sneh", image_url: null, updated_at });
    expect(url("2026-12-30T10:00:00Z")).toMatch(/\/api\/public\/og\/aktualita\/sneh\.jpg\?v=\d+$/);
    expect(url("2026-12-30T10:00:00Z")).not.toBe(url("2026-12-30T11:00:00Z"));
  });
  it("popis je perex, inak začiatok článku bez dátumu, nadpisu a emoji", () => {
    const a = { title: "❓ Výdatné sneženie ?", content: "" };
    expect(articleDescription({ ...a, perex: "Krátko ❄️ o snehu" })).toBe("Krátko o snehu");
    expect(
      articleDescription({
        title: "Výdatné sneženie",
        perex: " ",
        content: `30. 12. 2026\n\nVýdatné sneženie\n\n${VIDEO}\n\nNapadne 20 cm.`,
      }),
    ).toBe("Napadne 20 cm.");
    expect(plainText("−5 °C © SWS 1. 1.")).toContain("−5 °C");
  });
  it("dlhý text skráti s tromi bodkami", () => {
    expect(clampLines(["a", "b"], 2)).toEqual(["a", "b"]);
    expect(clampLines(["a", "b, ", "c"], 2)).toEqual(["a", "b…"]);
  });
});
