import { describe, expect, it } from "vitest";
import { buildForecastEval, EVAL_MODELS, EVAL_STATIONS, MEAN_MODEL } from "./forecast-eval";
import { buildForecastAccuracy } from "./forecast-accuracy";

const id = EVAL_STATIONS[0]!.id;
const obs = (date: string) => ({ date, stationId: id, tmax: 10, tmin: 0, precip: 0, gust: null });
const evaluation = buildForecastEval(
  7,
  EVAL_MODELS.flatMap((m, i) =>
    ["2026-12-20", "2026-12-21"].map((date) => ({
      date,
      stationId: id,
      model: m.id,
      // prvý model je presný, ostatné sú o 2 °C teplejšie
      tmax: i === 0 ? 10 : 12,
      tmin: i === 0 ? 0 : 2,
      precip: 0,
      gust: null,
    })),
  ),
  [obs("2026-12-20"), obs("2026-12-21")],
);

describe("verejná úspešnosť predpovedí", () => {
  const out = buildForecastAccuracy(evaluation);
  it("zoradí modely podľa chyby teploty a pridá priemer", () => {
    expect(out.models[0]!.id).toBe(EVAL_MODELS[0].id);
    expect(out.models[0]!.tempMae).toBe(0);
    expect(out.models.some((m) => m.id === MEAN_MODEL)).toBe(true);
  });
  it("dni idú od najnovšieho a podiely rastú", () => {
    expect(out.byDay.map((d) => d.date)).toEqual(["2026-12-21", "2026-12-20"]);
    const [a, b, c] = out.mean!.within!;
    expect(a).toBeLessThanOrEqual(b);
    expect(b).toBeLessThanOrEqual(c);
    expect(c).toBe(100);
    expect(out.mean!.rainHit).toBe(100);
  });
  it("bez údajov nespadne", () => {
    const empty = buildForecastAccuracy(buildForecastEval(7, [], []));
    expect(empty).toMatchObject({ evaluatedDays: 0, mean: null, byDay: [], models: [] });
  });
});
