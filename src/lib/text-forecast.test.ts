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
  it("pekné ráno, popoludní a večer dážď – bez presných hodín", () => {
    const text = dayText(
      day("2026-12-12", (H) =>
        H >= 14 && H < 19 ? { precip: 1.2, cloud: 100 } : { cloud: H < 12 ? 5 : 70 },
      ),
    ).join(" ");
    expect(text).toContain("ráno a dopoludnia jasno");
    expect(text).toContain("Popoludní a večer dážď, úhrn okolo 6 mm.");
    expect(text).not.toMatch(/\d\d:00/);
  });

  it("zrážky do konca dňa a celý deň", () => {
    expect(dayText(day("2026-12-12", (H) => (H >= 17 ? { precip: 1 } : {}))).join(" ")).toContain(
      "Večer a v noci dážď",
    );
    expect(dayText(day("2026-12-12", () => ({ precip: 1 }))).join(" ")).toContain(
      "Počas celého dňa dážď",
    );
    expect(dayText(day("2026-12-12", (H) => (H < 13 ? { precip: 1 } : {}))).join(" ")).toContain(
      "Do poludnia dážď",
    );
  });

  it("zrážky s krátkou prestávkou sú jedna vlna, nie dve vety", () => {
    const text = dayText(day("2026-12-12", (H) => (H === 20 || H === 23 ? { precip: 0.2 } : {})));
    expect(text.filter((s) => s.includes("dážď"))).toEqual(["Večer a v noci slabý dážď."]);
  });

  it("vzdialené zrážkové vlny ostávajú oddelené", () => {
    const text = dayText(
      day("2026-12-12", (H) => (H < 4 || (H >= 14 && H < 17) ? { precip: 1 } : {})),
    ).join(" ");
    expect(text).toContain("V noci dážď");
    expect(text).toContain("Popoludní dážď");
  });

  it("bez zrážok a vyjasňovanie v jednej vete", () => {
    const text = dayText(day("2026-12-12", (H) => ({ cloud: H < 18 ? 95 : 5 })));
    expect(text[0]).toBe("V noci, ráno a cez deň zamračené, večer vyjasňovanie, bez zrážok.");
  });

  it("búrková situácia: prehánky alebo búrky miestami", () => {
    const text = dayText(
      day("2026-07-12", (H) => (H >= 14 && H < 17 ? { precip: 3, cape: 900, temp: 25 } : {})),
    ).join(" ");
    expect(text).toContain("Popoludní miestami prehánky alebo búrky, úhrn okolo 9 mm.");
  });

  it("sneh a nárazy vetra", () => {
    const text = dayText(
      day("2026-12-12", (H) =>
        H >= 6 && H < 12 ? { precip: 1, snow: 1, temp: -2, gust: 65 } : { temp: -3 },
      ),
    ).join(" ");
    expect(text).toContain("Ráno a dopoludnia sneženie, napadnúť môže okolo 6 cm snehu.");
    expect(text).toContain("Ráno a dopoludnia nárazy vetra okolo 65 km/h.");
    expect(text).toContain("Teplota ráno okolo −3 °C, cez deň najviac −2 °C.");
  });

  it("popoludní už nepíše denné maximum, ale teplotu do polnoci", () => {
    const temps = (H: number) => ({ temp: H < 18 ? 3 : -2 });
    const late = dayText(day("2026-12-12", temps, 16)).join(" ");
    expect(late).toContain("Teplota do polnoci okolo −2 °C.");
    expect(late).not.toContain("cez deň najviac");
    expect(dayText(day("2026-12-12", temps, 10)).join(" ")).toContain("cez deň najviac 3 °C");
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
    expect(text).toContain(
      "Popoludní mrznúci dážď, úhrn okolo 6 mm; ostatné modely zrážky nečakajú.",
    );
    expect(mergeAladin(cons, aladin, "Košice").run).toBeNull();
  });
});
