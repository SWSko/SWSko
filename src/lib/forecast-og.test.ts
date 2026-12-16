import { describe, expect, it } from "vitest";
import { forecastDate, formatForecastDate } from "./forecast-og.server";
import { forecastOgMeta, todayKey } from "./og-image";

describe("náhľad predpovede", () => {
  it("dátum v slovenskom čase", () => {
    expect(formatForecastDate(new Date("2026-12-07T10:00:00Z"))).toBe("pondelok 7. decembra 2026");
    // 23:30 UTC je už nasledujúci deň v Bratislave
    expect(formatForecastDate(new Date("2026-12-07T23:30:00Z"))).toBe("utorok 8. decembra 2026");
  });
  it("dátum platnosti z názvu predpovede", () => {
    const pub = new Date("2026-12-06T18:00:00Z");
    const key = (d: Date) => d.toISOString().slice(0, 10);
    expect(key(forecastDate("Predpoveď na pondelok 7. 12. 2026", pub))).toBe("2026-12-07");
    expect(key(forecastDate("Výhľad na 8.12.", pub))).toBe("2026-12-08");
    expect(key(forecastDate("Predpoveď na 2. 1.", new Date("2026-12-30T10:00:00Z")))).toBe(
      "2027-01-02",
    );
    expect(forecastDate("Víkendová predpoveď", pub)).toBe(pub);
    expect(forecastDate("Predpoveď 31. 2.", pub)).toBe(pub);
  });
  it("adresa obrázka obsahuje dátum alebo id", () => {
    expect(todayKey(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
    const meta = forecastOgMeta("2026-12-08");
    expect(meta.find((m) => m.property === "og:image")?.content).toBe(
      "https://swsko.sk/api/public/og/predpoved/2026-12-08.jpg",
    );
    expect(meta.find((m) => m.property === "og:image:width")?.content).toBe("1200");
  });
});
