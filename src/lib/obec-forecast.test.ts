import { describe, expect, it } from "vitest";
import { axisRange, axisTicks, precipParts } from "@/components/WeatherChart";
import { currentHour, obecDays, obecHours, obecText, type ObecForecast } from "./obec-forecast";
import { nearestObec, searchPlaces, type Obec } from "./place-search";

const times = Array.from({ length: 30 }, (_, i) => {
  const d = i < 14 ? "2026-12-29" : "2026-12-30";
  return `${d}T${String((i + 10) % 24).padStart(2, "0")}:00`;
});
const fill = (v: number) => times.map(() => v);
const day = {
  date: "2026-12-30",
  tmax: 3,
  tmin: -2,
  precip: 4,
  snow: 4,
  snowShare: 1,
  frz: 0,
  gust: 40,
  cape: 0,
};
const f: ObecForecast = {
  run: "2026-12-29T06:00:00Z",
  times,
  series: {
    t: times.map((_, i) => i),
    p: fill(0.1),
    s: fill(0),
    n: fill(100),
    g: fill(20),
    k: fill(1),
  },
  days: [day],
  at: { lat: 49, lon: 19 },
};

describe("predpoveď pre obec", () => {
  it("hodina je v miestnom čase, aj o polnoci", () => {
    expect(currentHour(new Date("2026-12-29T14:20:00Z"))).toBe("2026-12-29T15:00");
    expect(currentHour(new Date("2026-12-29T23:05:00Z"))).toBe("2026-12-30T00:00");
  });

  it("minulé hodiny vynechá a určí druh zrážok", () => {
    const h = obecHours(f, "2026-12-29T15:00");
    expect(h[0]?.time).toBe("2026-12-29T15:00");
    expect(h[0]?.type).toBe("dážď");
    const snow = { ...f, series: { ...f.series, s: fill(0.1) } };
    expect(obecHours(snow, "2026-12-29T15:00")[0]?.type).toBe("sneh");
    const ice = { ...f, series: { ...f.series, k: fill(5) } };
    expect(obecHours(ice, "2026-12-29T15:00")[0]?.type).toBe("mrznúci dážď");
  });

  it("neúplný dnešok dopočíta zo zvyšných hodín", () => {
    const [today, next] = obecDays(f, "2026-12-29T15:00");
    expect(today).toMatchObject({ date: "2026-12-29", from: "15:00", tmin: 5, tmax: 13 });
    expect(today?.precip).toBe(0.9);
    expect(next).toMatchObject({ date: "2026-12-30", from: null, type: "sneh" });
  });

  it("mrznúci dážď označí celý deň, len keď prevláda", () => {
    const k = (n: number) => times.map((t) => (t.startsWith("2026-12-30") && n-- > 0 ? 5 : 1));
    const days = (n: number) =>
      obecDays({ ...f, series: { ...f.series, k: k(n) } }, "2026-12-30T00:00");
    expect(days(2)[0]).toMatchObject({ type: "sneh", freezingHours: 2 });
    expect(days(12)[0]).toMatchObject({ type: "mrznúci dážď", freezingHours: 12 });
    expect(days(0)[0]?.freezingHours).toBe(0);
  });

  it("text vznikne z jedného modelu a nespomína iné", () => {
    const days = obecText({ ...f, series: { ...f.series, p: fill(0.5) } }, "2026-12-29T15:00");
    expect(days.map((d) => d.date)).toEqual(["2026-12-29", "2026-12-30"]);
    const all = days.flatMap((d) => d.text).join(" ");
    expect(all).toMatch(/dážď|dažď|zráž/i);
    expect(all).not.toMatch(/model|ALADIN/);
  });

  it("os teploty má kroky po 5 °C, zrážky a vietor začínajú nulou", () => {
    expect(axisRange("temp", [-3, 7])).toEqual([-5, 10]);
    expect(axisRange("temp", [5, 5])).toEqual([5, 10]);
    expect(axisRange("precip", [0, 0.3])).toEqual([0, 2]);
    expect(axisRange("gust", [70])).toEqual([0, 80]);
  });

  it("značky teploty sú celé násobky a obsahujú nulu", () => {
    expect(axisTicks("temp", -5, 10)).toEqual([-5, 0, 5, 10]);
    expect(axisTicks("temp", -15, 10)).toEqual([-10, 0, 10]);
    expect(axisTicks("precip", 0, 4)).toEqual([0, 2, 4]);
  });

  it("stĺpec zrážok delí na dážď, sneh a mrznúci dážď", () => {
    expect(precipParts({ precip: 2, snow: 0.5, type: "dážď so snehom" })).toEqual({
      rain: 1.5,
      snow: 0.5,
      ice: 0,
    });
    expect(precipParts({ precip: 1, snow: 1.2, type: "sneh" })).toEqual({
      rain: 0,
      snow: 1,
      ice: 0,
    });
    expect(precipParts({ precip: 1, snow: 0, type: "mrznúci dážď" })).toEqual({
      rain: 0,
      snow: 0,
      ice: 1,
    });
  });

  it("dni z minulosti nezobrazí", () => {
    expect(obecDays(f, "2026-12-31T00:00")).toEqual([]);
  });
});

describe("hľadanie obce", () => {
  const obce: Obec[] = [
    { n: "Terchová", o: "Žilina", lat: 49.25, lon: 19.03 },
    { n: "Poprad", o: "Poprad", lat: 49.05, lon: 20.3 },
  ];
  it("výsledok nesie názov obce", () => {
    expect(searchPlaces([], obce, "terch")[0]).toMatchObject({ obec: "Terchová", okres: "Žilina" });
  });
  it("nájde obec najbližšie k polohe", () => {
    expect(nearestObec(obce, 49.06, 20.28)?.obec.n).toBe("Poprad");
    expect(nearestObec([], 49, 20)).toBeNull();
  });
});
