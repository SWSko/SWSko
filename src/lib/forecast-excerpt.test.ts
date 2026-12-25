import { describe, expect, it } from "vitest";
import { forecastExcerpt } from "./forecast-excerpt";

describe("úryvok predpovede", () => {
  it("vyberie situáciu", () => {
    expect(
      forecastExcerpt(
        "📅 Predpoveď na piatok 25. 12. 2026\n📑 Situácia: Od západu sa priblíži teplý front. ⭐ Noc: Počas noci",
      ),
    ).toBe("Od západu sa priblíži teplý front.");
  });
  it("bez situácie skráti text na celé slovo a bez emotikonov", () => {
    const out = forecastExcerpt(`🌡️ ${"Teplota vystúpi na desať stupňov. ".repeat(12)}`, 60);
    expect(out.startsWith("Teplota")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(61);
    expect(out.endsWith("…")).toBe(true);
  });
});
