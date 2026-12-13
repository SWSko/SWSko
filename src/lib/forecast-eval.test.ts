import { describe, expect, it } from "vitest";
import {
  bratislavaDay,
  bratislavaHour,
  bratislavaMidnight,
  buildForecastEval,
  overallScore,
  parseShmuPeriodEnd,
  summarize,
  EVAL_STATIONS,
} from "./forecast-eval";

const day = (tmax: number | null, tmin: number | null, precip: number | null, gust: number | null) => ({
  tmax,
  tmin,
  precip,
  gust,
});

describe("vyhodnotenie predpovedí", () => {
  it("počíta priemernú chybu teploty, vetra a zásah zrážok", () => {
    const s = summarize("x", [
      { forecast: day(10, 2, 0, 40), observed: day(8, 3, 0.2, 30) },
      { forecast: day(5, 0, 3, 20), observed: day(6, 0, 0, 30) },
    ]);
    expect(s.tmaxMae).toBe(1.5);
    expect(s.tmaxBias).toBe(0.5);
    expect(s.tminMae).toBe(0.5);
    expect(s.gustMae).toBe(10);
    // prvý deň: obe pod 0,5 mm = zásah; druhý deň: model dážď, stanica sucho = omyl
    expect(s.precipHit).toBe(50);
    expect(s.cases).toBe(2);
  });

  it("úhrn presne 0,5 mm je deň so zrážkami", () => {
    const s = summarize("x", [{ forecast: day(null, null, 0.5, null), observed: day(null, null, 0.4, null) }]);
    expect(s.precipHit).toBe(0);
  });

  it("celková známka: teplota 50 %, zrážky 30 %, vietor 20 %", () => {
    expect(overallScore({ tempMae: 0, precipHit: 100, gustMae: 0 })).toBe(100);
    // chyba 2 °C = 50 b., zásah 100 %, chyba nárazu 25 km/h = 0 b. → 25 + 30 + 0
    expect(overallScore({ tempMae: 2, precipHit: 100, gustMae: 25 })).toBe(55);
    expect(overallScore({ tempMae: 10, precipHit: 0, gustMae: 100 })).toBe(0);
  });

  it("chýbajúca zložka sa vynechá a váhy sa prepočítajú", () => {
    expect(overallScore({ tempMae: 2, precipHit: null, gustMae: null })).toBe(50);
    expect(overallScore({ tempMae: null, precipHit: null, gustMae: null })).toBeNull();
  });

  it("zoradí modely od najpresnejšieho a deň bez meraní nechá čakať", () => {
    const id = EVAL_STATIONS[0]!.id;
    const out = buildForecastEval(
      7,
      [
        { date: "2026-12-12", stationId: id, model: "a", ...day(5, 0, 0, 20) },
        { date: "2026-12-12", stationId: id, model: "b", ...day(9, 4, 2, 60) },
        { date: "2026-12-13", stationId: id, model: "a", ...day(5, 0, 0, 20) },
      ],
      [{ date: "2026-12-12", stationId: id, ...day(5, 0, 0, 22) }],
    );
    expect(out.overall.map((m) => m.model)).toEqual(["a", "b"]);
    expect(out.evaluatedDays).toBe(1);
    expect(out.pendingDays).toEqual(["2026-12-13"]);
    expect(out.byStation[0]?.models[0]?.model).toBe("a");
  });

  it("miestny deň, hodina a polnoc v Bratislave v zime aj v lete", () => {
    const winter = new Date("2026-12-13T22:00:00Z");
    expect(bratislavaHour(winter)).toBe(23);
    expect(bratislavaDay(winter, 1)).toBe("2026-12-14");
    expect(bratislavaMidnight("2026-12-13").toISOString()).toBe("2026-12-12T23:00:00.000Z");
    const summer = new Date("2026-07-01T21:00:00Z");
    expect(bratislavaHour(summer)).toBe(23);
    expect(bratislavaMidnight("2026-07-01").toISOString()).toBe("2026-06-30T22:00:00.000Z");
  });

  it("číta koniec obdobia z popisu SHMÚ", () => {
    expect(parseShmuPeriodEnd("Úhrny zrážok za 24 hod. k dátumu a času 3.1.2027 0:00")).toEqual({
      day: "2027-01-03",
      time: "00:00",
    });
    expect(parseShmuPeriodEnd("bez dátumu")).toBeNull();
  });
});
