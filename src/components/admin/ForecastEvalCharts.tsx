import { useState } from "react";
import ForecastEvalCompare from "@/components/admin/ForecastEvalCompare";
import ForecastEvalStations from "@/components/admin/ForecastEvalStations";
import ForecastEvalTrend from "@/components/admin/ForecastEvalTrend";
import ModelName from "@/components/admin/ModelName";
import { Card, Toggle } from "@/components/admin/StatsBits";
import {
  METRICS,
  colorOf,
  shortLabel,
  show,
  sortBy,
  type Metric,
} from "@/components/admin/forecast-eval-bits";
import { MEAN_MODEL, type ForecastEval, type ModelSummary } from "@/lib/forecast-eval";

function RankBars({
  models,
  metric,
  pick,
  onPick,
}: {
  models: ModelSummary[];
  metric: Metric;
  pick: string;
  onPick: (model: string) => void;
}) {
  const { get } = METRICS[metric];
  const max = metric === "score" ? 100 : Math.max(0.1, ...models.map((m) => get(m) ?? 0));
  return (
    <ol className="space-y-1">
      {sortBy(models, metric).map((m) => {
        const v = get(m);
        return (
          <li key={m.model}>
            <button
              type="button"
              onClick={() => onPick(m.model)}
              className="grid w-full grid-cols-[8.5rem_minmax(0,1fr)_4.25rem] items-center gap-3 rounded-md px-1 py-1.5 text-left text-sm hover:bg-accent/40"
            >
              <span className={`truncate ${m.model === pick ? "font-semibold" : ""}`}>
                <ModelName id={m.model} short />
              </span>
              <span className="h-3">
                {v != null && (
                  <span
                    className="block h-full min-w-0.5 rounded-r"
                    style={{ width: `${(v / max) * 100}%`, background: colorOf(m.model, pick) }}
                  />
                )}
              </span>
              <span className="text-right font-semibold tabular-nums">{show(v, metric)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} a ${names.at(-1)}`;

/** Záver rebríčka jednou vetou; rovnaké hodnoty sa vymenujú spolu. */
function verdict(models: ModelSummary[], metric: Metric): string {
  const { get } = METRICS[metric];
  const ranked = sortBy(models, metric).filter((m) => get(m) != null);
  const tied = (from: ModelSummary[]) => from.filter((m) => get(m) === get(from[0]!));
  if (!ranked.length) return "V tomto období niet čo porovnať.";
  const top = tied(ranked);
  const names = (items: ModelSummary[]) => list(items.map((m) => shortLabel(m.model)));
  const first = `${top.length > 1 ? "Najpresnejšie sú" : "Najpresnejší je"} ${names(top)} (${show(get(top[0]!), metric)}).`;
  const mean = ranked.find((m) => m.model === MEAN_MODEL);
  if (!mean || (top.includes(mean) && top.length > 1)) return first;
  if (!top.includes(mean)) {
    const place = ranked.findIndex((m) => get(m) === get(mean)) + 1;
    return `${first} Priemer SWS je na ${place}. mieste (${show(get(mean), metric)}).`;
  }
  const rest = ranked.filter((m) => m !== mean);
  if (!rest.length) return first;
  const next = tied(rest);
  return `${first} Z modelov ${next.length > 1 ? "vedú" : "vedie"} ${names(next)} (${show(get(next[0]!), metric)}).`;
}

type Part = "poradie" | "porovnanie" | "stanice";

/** Grafy vyhodnotenia v troch častiach; veličinu prepína spoločný prepínač. */
export default function ForecastEvalCharts({ data }: { data: ForecastEval }) {
  const [part, setPart] = useState<Part>("poradie");
  const [metric, setMetric] = useState<Metric>("score");
  const [picked, setPicked] = useState<[string, string] | null>(null);
  const ids = data.overall.map((m) => m.model);
  const others = ids.filter((id) => id !== MEAN_MODEL);
  const hasMean = ids.includes(MEAN_MODEL);
  const columns = hasMean ? [MEAN_MODEL, ...others] : others;
  const pair: [string, string] =
    picked && picked.every((id) => ids.includes(id))
      ? picked
      : [columns[0] ?? "", columns[1] ?? ""];
  // v poradí je oranžový model, ktorý vo zvolenej veličine vedie
  const leader =
    sortBy(
      data.overall.filter((m) => m.model !== MEAN_MODEL),
      metric,
    )[0]?.model ?? "";
  const { title } = METRICS[metric];
  const compare = (id: string) => {
    if (hasMean) setPicked([MEAN_MODEL, id === MEAN_MODEL ? leader : id]);
    else setPicked([id, others.find((o) => o !== id) ?? id]);
    setPart("porovnanie");
  };

  return (
    <section className="mt-6" aria-label="Grafy vyhodnotenia">
      <div className="flex flex-wrap items-center gap-3">
        <Toggle<Part>
          label="Časť grafov"
          value={part}
          onChange={setPart}
          options={[
            { value: "poradie", label: "Poradie" },
            { value: "porovnanie", label: "Porovnanie" },
            { value: "stanice", label: "Stanice" },
          ]}
        />
        <Toggle<Metric>
          label="Veličina v grafoch"
          value={metric}
          onChange={setMetric}
          options={(Object.keys(METRICS) as Metric[]).map((k) => ({
            value: k,
            label: METRICS[k].label,
          }))}
        />
      </div>

      {part === "poradie" && (
        <>
          <p className="mt-4 text-base font-medium">{verdict(data.overall, metric)}</p>
          <Card
            title={`${title} – ${metric === "score" ? "viac" : "menej"} je lepšie`}
            className="mt-4"
          >
            <RankBars models={data.overall} metric={metric} pick={leader} onPick={compare} />
            <p className="mt-2 text-xs text-muted-foreground">
              Kliknutím na model ho porovnáš s Priemerom SWS.
            </p>
          </Card>
          <Card title={`Vývoj po dňoch – ${title.toLowerCase()}`} className="mt-4">
            <ForecastEvalTrend
              byDay={data.byDay}
              models={columns}
              metric={metric}
              colors={{ [MEAN_MODEL]: "var(--eval-mean)", [leader]: "var(--eval-pick)" }}
            />
          </Card>
        </>
      )}
      {part === "porovnanie" && (
        <ForecastEvalCompare data={data} metric={metric} pair={pair} onPair={setPicked} />
      )}
      {part === "stanice" && <ForecastEvalStations data={data} metric={metric} models={columns} />}
    </section>
  );
}
