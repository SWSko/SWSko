import { describe, expect, it } from "vitest";
import {
  bratislavaDay,
  bratislavaHour,
  bratislavaMidnight,
  buildDayDetail,
  buildForecastEval,
  errorCounts,
  heidke,
  meanForecasts,
  MEAN_MODEL,
  overallScore,
  scoreCommon,
  scoreParts,
  parseShmuPeriodEnd,
  summarize,
  EVAL_STATIONS,
} from "./forecast-eval";

const day = (
  tmax: number | null,
  tmin: number | null,
  precip: number | null,
  gust: number | null,
) => ({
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
    const s = summarize("x", [
      { forecast: day(null, null, 0.5, null), observed: day(null, null, 0.4, null) },
    ]);
    expect(s.precipHit).toBe(0);
  });

  it("celková známka: teplota 60 %, zrážky 40 %, vietor sa nepočíta", () => {
    expect(overallScore({ temp: 100, precip: 100, wind: 100 })).toBe(100);
    expect(overallScore({ temp: 50, precip: 100, wind: 0 })).toBe(70);
    expect(overallScore({ temp: 0, precip: 0, wind: 0 })).toBe(0);
  });

  it("chýbajúca zložka sa vynechá a váhy sa prepočítajú", () => {
    expect(overallScore({ temp: 50, precip: null, wind: null })).toBe(50);
    expect(overallScore({ temp: null, precip: null, wind: null })).toBeNull();
    expect(overallScore({ temp: 50, precip: 100, wind: 100 }, ["temp"])).toBe(50);
  });

  it("body zložiek: teplota, zrážky (Heidke + úhrn), vietor", () => {
    const p = scoreParts({
      tempMae: 2,
      precipHit: 80,
      precipHss: 0.6,
      precipWetMae: 3,
      gustMae: 25,
    });
    expect(p.temp).toBe(50);
    // 0,5 × 60 + 0,5 × (100 − 30)
    expect(p.precip).toBe(65);
    expect(p.wind).toBe(0);
    // Heidke nedefinované → podiel trafených dní; bez daždivých dní úhrn 100
    expect(
      scoreParts({
        tempMae: null,
        precipHit: 100,
        precipHss: null,
        precipWetMae: null,
        gustMae: null,
      }).precip,
    ).toBe(100);
  });

  it("Heidkeho skóre", () => {
    expect(heidke(5, 0, 0, 5)).toBe(1);
    expect(heidke(0, 0, 0, 10)).toBeNull();
    expect(heidke(0, 5, 5, 0)).toBe(-1);
    // model hlási dážď každý deň: trafí všetky daždivé, ale skóre je 0
    expect(heidke(3, 7, 0, 0)).toBe(0);
  });

  it("chyba úhrnu len v daždivých dňoch", () => {
    const s = summarize("x", [
      { forecast: day(null, null, 0, null), observed: day(null, null, 0.1, null) },
      { forecast: day(null, null, 4, null), observed: day(null, null, 1, null) },
      { forecast: day(null, null, 0.2, null), observed: day(null, null, 2.2, null) },
    ]);
    expect(s.precipWetMae).toBe(2.5);
    expect(s.precipHss).not.toBeNull();
  });

  it("známka v rebríčku len zo zložiek, ktoré majú všetky modely", () => {
    const a = summarize("a", [{ forecast: day(5, 0, null, null), observed: day(7, 0, 0, 30) }]);
    const b = summarize("b", [{ forecast: day(5, 0, 0, 30), observed: day(7, 0, 0, 30) }]);
    expect(b.score).toBeGreaterThan(a.score!);
    const [ra, rb] = scoreCommon([a, b]);
    // obom ostane len teplota (chyba 1 °C = 75 b.)
    expect(ra!.score).toBe(75);
    expect(rb!.score).toBe(75);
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

  it("porovnáva až odo dňa, keď majú predpoveď všetky modely", () => {
    const id = EVAL_STATIONS[0]!.id;
    const out = buildForecastEval(
      7,
      [
        { date: "2026-12-12", stationId: id, model: "a", ...day(5, 0, 0, 20) },
        { date: "2026-12-13", stationId: id, model: "a", ...day(9, 4, 0, 20) },
        { date: "2026-12-13", stationId: id, model: "b", ...day(5, 0, 0, 20) },
      ],
      [
        { date: "2026-12-12", stationId: id, ...day(5, 0, 0, 20) },
        { date: "2026-12-13", stationId: id, ...day(5, 0, 0, 20) },
      ],
    );
    expect(out.since).toBe("2026-12-13");
    expect(out.byDay.map((d) => d.date)).toEqual(["2026-12-13"]);
    // bezchybný 12. 12. modelu „a“ sa neráta, lebo „b“ vtedy ešte nebol
    expect(out.overall.map((m) => m.model)).toEqual(["b", "a"]);
    expect(out.overall.every((m) => m.cases === 1)).toBe(true);
  });

  it("podrobnosti dňa: víťaz veličiny a najväčší omyl", () => {
    const [s1, s2] = [EVAL_STATIONS[0]!, EVAL_STATIONS[1]!];
    const d = "2026-12-13";
    const detail = buildDayDetail(
      d,
      [
        { date: d, stationId: s1.id, model: "a", ...day(6, 0, null, null) },
        { date: d, stationId: s2.id, model: "a", ...day(7, 0, null, null) },
        { date: d, stationId: s1.id, model: "b", ...day(5, 3, null, null) },
        // „b“ má len jednu stanicu – víťazom maxima byť nemôže, hoci ju trafil presne
      ],
      [
        { date: d, stationId: s1.id, ...day(5, 0, null, null) },
        { date: d, stationId: s2.id, ...day(5, 0, null, null) },
      ],
    );
    expect(detail.winners.tmax).toEqual({ model: "a", mae: 1.5, cases: 2 });
    expect(detail.misses.tmin).toMatchObject({
      model: "b",
      stationId: s1.id,
      forecast: 3,
      observed: 0,
    });
    expect(detail.stations).toHaveLength(2);
  });

  it("priemer modelov: teplota priemer, zrážky medián, aspoň tri modely", () => {
    const id = EVAL_STATIONS[0]!.id;
    const d = "2026-12-13";
    const row = (model: string, v: ReturnType<typeof day>) => ({
      date: d,
      stationId: id,
      model,
      ...v,
    });
    const rows = [
      row("a", day(4, 0, 0, null)),
      row("b", day(6, 1, 9, null)),
      row("c", day(8, null, 0.2, null)),
    ];
    // minimum majú len dva modely, náraz žiadny
    expect(meanForecasts(rows)).toEqual([row(MEAN_MODEL, day(6, null, 0.2, null))]);
    expect(meanForecasts(rows.slice(0, 2))).toEqual([]);
    const out = buildForecastEval(7, rows, [{ date: d, stationId: id, ...day(6, 0, 0, null) }]);
    expect(out.since).toBe(d);
    expect(out.overall.find((m) => m.model === MEAN_MODEL)?.tmaxMae).toBe(0);
  });

  it("veľkosť chýb: hranica patrí do lepšej skupiny, suché dni sa pri zrážkach nerátajú", () => {
    const out = errorCounts("x", [
      { forecast: day(5.1, 0, 0, null), observed: day(4.1, 3.1, 0.2, null) },
      { forecast: day(5, null, 0, null), observed: day(3, 1, 4, null) },
    ]);
    expect(out.tmax).toEqual([1, 1, 0, 0]);
    expect(out.tmin).toEqual([0, 0, 0, 1]);
    expect(out.precip).toEqual([0, 0, 1, 0]);
  });

  it("dážď, počasie a časový rad staníc", () => {
    const [s1, s2] = [EVAL_STATIONS[0]!.id, EVAL_STATIONS[1]!.id];
    const f = (date: string, stationId: number, v: ReturnType<typeof day>) => ({
      date,
      stationId,
      model: "a",
      ...v,
    });
    const o = (date: string, stationId: number, v: ReturnType<typeof day>) => ({
      date,
      stationId,
      ...v,
    });
    const out = buildForecastEval(
      7,
      [
        f("2026-12-14", s1, day(1, -3, 2, null)),
        f("2026-12-13", s1, day(-1, -6, 0, null)),
        f("2026-12-13", s2, day(6, 2, 3, null)),
        f("2026-12-15", s1, day(9, 9, 9, null)),
      ],
      [
        o("2026-12-13", s1, day(-2, -5, 1, null)),
        o("2026-12-13", s2, day(5, 1, 4, null)),
        o("2026-12-14", s1, day(2, -1, 0, null)),
      ],
    );
    expect(out.overall[0]!.rain).toEqual({ hit: 1, falseAlarm: 1, missed: 1, dry: 0 });
    expect(out.weather.map((w) => [w.id, w.days, w.models[0]!.mae])).toEqual([
      ["ice", 1, 1],
      ["frost", 1, 1.5],
      ["mild", 1, 1],
      ["dry", 1, 1.5],
      ["wet", 1, 1],
    ]);
    // deň bez merania v rade nie je, dni idú od najstaršieho
    expect(out.series.dates).toEqual(["2026-12-13", "2026-12-14"]);
    const first = out.series.stations.find((s) => s.stationId === s1)!;
    expect(first.observed.tmax).toEqual([-2, 2]);
    expect(first.models["a"]!.tmax).toEqual([-1, 1]);
    const second = out.series.stations.find((s) => s.stationId === s2)!;
    expect(second.observed.tmax).toEqual([5, null]);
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
