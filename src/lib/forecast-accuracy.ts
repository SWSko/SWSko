import {
  EVAL_STATIONS,
  MEAN_MODEL,
  modelLabel,
  type ForecastEval,
  type ModelSummary,
} from "./forecast-eval";

export const ACCURACY_PERIODS = [7, 30] as const;
export type AccuracyPeriod = (typeof ACCURACY_PERIODS)[number];

/** Verejný výber z vyhodnotenia predpovedí – len to, čo stránka ukazuje. */
export type ForecastAccuracy = {
  days: number;
  evaluatedDays: number;
  stations: number;
  /** „Priemer SWS“ – priemer všetkých sledovaných modelov */
  mean: {
    tmaxMae: number | null;
    tminMae: number | null;
    /** podiel trafených „prší / neprší“ [%] */
    rainHit: number | null;
    /** podiel teplôt (maximum aj minimum) s chybou do 1, 2 a 3 °C [%] */
    within: [number, number, number] | null;
  } | null;
  /** od najnovšieho dňa */
  byDay: Array<{
    date: string;
    tmaxMae: number | null;
    tminMae: number | null;
    rainHit: number | null;
  }>;
  /** od najmenšej chyby teploty */
  models: Array<{ id: string; label: string; tempMae: number | null; rainHit: number | null }>;
};

/** Priemerná chyba teploty z maxima a minima; ak jedno chýba, platí druhé. */
function tempMae(m: ModelSummary): number | null {
  const list = [m.tmaxMae, m.tminMae].filter((v): v is number => v != null);
  return list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : null;
}

export function buildForecastAccuracy(evaluation: ForecastEval): ForecastAccuracy {
  const mean = evaluation.overall.find((m) => m.model === MEAN_MODEL);
  const errors = evaluation.errors.find((e) => e.model === MEAN_MODEL);
  const bins = errors ? errors.tmax.map((v, i) => v + errors.tmin[i]!) : [];
  const total = bins.reduce((a, b) => a + b, 0);
  const share = (n: number) =>
    Math.round((100 * bins.slice(0, n).reduce((a, b) => a + b, 0)) / total);
  return {
    days: evaluation.days,
    evaluatedDays: evaluation.evaluatedDays,
    stations: evaluation.byStation.length || EVAL_STATIONS.length,
    mean: mean
      ? {
          tmaxMae: mean.tmaxMae,
          tminMae: mean.tminMae,
          rainHit: mean.precipHit,
          within: total ? [share(1), share(2), share(3)] : null,
        }
      : null,
    byDay: evaluation.byDay.flatMap(({ date, models }) => {
      const m = models.find((x) => x.model === MEAN_MODEL);
      return m ? [{ date, tmaxMae: m.tmaxMae, tminMae: m.tminMae, rainHit: m.precipHit }] : [];
    }),
    models: evaluation.overall
      .map((m) => ({
        id: m.model,
        label: modelLabel(m.model),
        tempMae: tempMae(m),
        rainHit: m.precipHit,
      }))
      .sort((a, b) => (a.tempMae ?? 99) - (b.tempMae ?? 99) || a.label.localeCompare(b.label)),
  };
}
