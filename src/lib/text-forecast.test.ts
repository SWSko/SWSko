import { describe, expect, it } from "vitest";
import { buildDays, consensus, dayText, type ModelHour } from "./text-forecast";

const h = (over: Partial<ModelHour> = {}): ModelHour => ({
  temp: 5,
  precip: 0,
  snow: 0,
  cloud: 10,
  gust: 20,
  code: 0,
  cape: 0,
  ...over,
});

/** Deň, kde všetky 3 modely dávajú rovnaké hodnoty podľa hodiny. */
const day = (date: string, f: (hour: number) => Partial<ModelHour>, from = 0) =>
  Array.from({ length: 24 - from }, (_, i) => {
    const H = i + from;
    const time = `${date}T${String(H).padStart(2, "0")}:00`;
    return consensus(time, [h(f(H)), h(f(H)), h(f(H))]);
  });

describe("text-forecast", () => {
  it("pekné ráno, od 14:00 do 19:00 dážď", () => {
    const text = dayText(
      day("2026-12-12", (H) =>
        H >= 14 && H < 19 ? { precip: 1.2, cloud: 100 } : { cloud: H < 12 ? 5 : 70 },
      ),
    ).join(" ");
    expect(text).toContain("ráno jasno");
    expect(text).toContain("Od 14:00 do 19:00 dážď");
  });

  it("zrážky do konca dňa a celý deň", () => {
    expect(dayText(day("2026-12-12", (H) => (H >= 17 ? { precip: 1 } : {}))).join(" ")).toContain(
      "Od 17:00 dážď",
    );
    expect(dayText(day("2026-12-12", () => ({ precip: 1 }))).join(" ")).toContain(
      "Počas celého dňa",
    );
  });

  it("sneh a nárazy vetra", () => {
    const text = dayText(
      day("2026-12-12", (H) =>
        H >= 6 && H < 12 ? { precip: 1, snow: 1, temp: -2, gust: 65 } : { temp: -3 },
      ),
    ).join(" ");
    expect(text).toContain("sneženie");
    expect(text).toContain("Nárazy vetra do 65 km/h");
  });

  it("dnes začína od aktuálnej hodiny, najviac 3 dni", () => {
    const hours = [
      ...day("2026-12-11", () => ({})),
      ...day("2026-12-12", () => ({})),
      ...day("2026-12-13", () => ({})),
      ...day("2026-12-14", () => ({})),
    ];
    const days = buildDays(hours, "2026-12-11T15:00");
    expect(days.map((d) => d.label)).toEqual(["Dnes", "Zajtra", "Pozajtra"]);
    expect(days[0]!.text.join(" ")).not.toContain("Ráno");
  });
});

describe("text-forecast ALADIN", () => {
  it("ALADIN je primárny, ostatné modely len kontrola", async () => {
    const { mergeAladin } = await import("./text-forecast.data");
    const times = Array.from(
      { length: 24 },
      (_, H) => `2026-12-12T${String(H).padStart(2, "0")}:00`,
    );
    const cons = day("2026-12-12", () => ({})); // ostatné modely: sucho
    const col = (f: (H: number) => number) => times.map((_, H) => f(H));
    const aladin = {
      run: "2026-12-12T00:00:00Z",
      generated: "",
      districts: [],
      hourly: {
        times,
        districts: {
          Poprad: {
            t: col(() => 3),
            p: col((H) => (H >= 14 && H < 18 ? 1.5 : 0)),
            s: col(() => 0),
            n: col((H) => (H < 12 ? 5 : 90)),
            g: col(() => 20),
            c: col(() => 0),
            k: col((H) => (H >= 14 && H < 18 ? 5 : 0)),
          },
        },
      },
    };
    const { hours, run } = mergeAladin(cons, aladin, "Poprad");
    expect(run).toBe("2026-12-12T00:00:00Z");
    const text = dayText(hours).join(" ");
    expect(text).toContain("Od 14:00 do 18:00 mrznúci dážď");
    expect(text).toContain("ostatné modely zrážky nečakajú");
    expect(mergeAladin(cons, aladin, "Košice").run).toBeNull();
  });
});
