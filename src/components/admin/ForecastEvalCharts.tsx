import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, Dot, Toggle } from "@/components/admin/StatsBits";
import {
  AXIS_TICK,
  COLORS,
  METRICS,
  OTHER,
  colorOf,
  num,
  shortDay,
  shortLabel,
  show,
  signed,
  sortBy,
  type Metric,
} from "@/components/admin/forecast-eval-bits";
import {
  ErrorShares,
  RainBars,
  StationMap,
  StationTrend,
  WeatherTable,
} from "@/components/admin/ForecastEvalInsights";
import { MEAN_MODEL, modelLabel, type ForecastEval, type ModelSummary } from "@/lib/forecast-eval";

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
        const mean = m.model === MEAN_MODEL;
        return (
          <li key={m.model}>
            <button
              type="button"
              disabled={mean}
              aria-pressed={mean ? undefined : m.model === pick}
              onClick={() => onPick(m.model)}
              className="grid w-full grid-cols-[8.5rem_minmax(0,1fr)_4.25rem] items-center gap-3 rounded-md px-1 py-1.5 text-left text-sm enabled:hover:bg-accent/40"
            >
              <span className={`truncate ${mean || m.model === pick ? "font-semibold" : ""}`}>
                {mean ? modelLabel(m.model) : shortLabel(m.model)}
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

function Trend({
  byDay,
  models,
  metric,
  pick,
}: {
  byDay: ForecastEval["byDay"];
  models: string[];
  metric: Metric;
  pick: string;
}) {
  const { get } = METRICS[metric];
  const rows = [...byDay].reverse().map((d) => ({
    date: d.date,
    ...Object.fromEntries(d.models.map((m) => [m.model, get(m)])),
  })) as Array<{ date: string } & Record<string, number | null | string>>;
  // zvýraznené čiary sa kreslia posledné, aby boli navrchu
  const order = [...models].sort(
    (a, b) => Number(a === MEAN_MODEL || a === pick) - Number(b === MEAN_MODEL || b === pick),
  );
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" opacity={0.6} vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDay}
            tick={AXIS_TICK}
            stroke="var(--border)"
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v: number) => v.toLocaleString("sk-SK")}
            tick={AXIS_TICK}
            stroke="var(--border)"
            domain={
              metric === "score" ? [(min: number) => Math.floor(min / 10) * 10, 100] : [0, "auto"]
            }
          />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={({ active, label }) => {
              const row = active ? rows.find((r) => r.date === label) : undefined;
              const day = row && byDay.find((d) => d.date === row.date);
              if (!day) return null;
              return (
                <div className="rounded-lg border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-lg">
                  <p className="mb-1 font-semibold">{shortDay(day.date)}</p>
                  {sortBy(day.models, metric).map((m) => (
                    <p key={m.model} className="flex items-center gap-2">
                      <Dot color={colorOf(m.model, pick)} />
                      <span className="flex-1">{shortLabel(m.model)}</span>
                      <span className="pl-3 font-semibold tabular-nums">
                        {show(get(m), metric)}
                      </span>
                    </p>
                  ))}
                </div>
              );
            }}
          />
          {order.map((id) => {
            const strong = id === MEAN_MODEL || id === pick;
            return (
              <Line
                key={id}
                type="linear"
                dataKey={id}
                stroke={colorOf(id, pick)}
                strokeWidth={strong ? 2.5 : 1}
                dot={
                  rows.length < 15 && strong
                    ? { r: 3, strokeWidth: 0, fill: colorOf(id, pick) }
                    : false
                }
                activeDot={strong ? { r: 4 } : false}
                connectNulls={false}
                isAnimationActive={false}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function BiasBar({ value, max }: { value: number | null; max: number }) {
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-2">
      <span className="relative block h-3">
        <span className="absolute -inset-y-1 left-1/2 w-px bg-border" />
        {value != null && value !== 0 && (
          <span
            className={`absolute inset-y-0 ${value > 0 ? "left-1/2 rounded-r" : "right-1/2 rounded-l"}`}
            style={{
              width: `${(Math.abs(value) / max) * 50}%`,
              background: value > 0 ? "var(--eval-warm)" : "var(--eval-cold)",
            }}
          />
        )}
      </span>
      <span className="text-right text-xs tabular-nums">{value == null ? "–" : signed(value)}</span>
    </span>
  );
}

function BiasChart({ models }: { models: ModelSummary[] }) {
  const max = Math.max(
    1,
    ...models.flatMap((m) => [m.tmaxBias, m.tminBias].map((v) => Math.abs(v ?? 0))),
  );
  const cols =
    "grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_minmax(0,1fr)]";
  return (
    <div>
      <div className={`${cols} mb-1 text-xs text-muted-foreground`}>
        <span />
        <span className="pr-12 text-center">Max. teplota</span>
        <span className="pr-12 text-center">Min. teplota</span>
      </div>
      <ul>
        {models.map((m) => (
          <li key={m.model} className={`${cols} py-1.5 text-sm`}>
            <span className={`truncate ${m.model === MEAN_MODEL ? "font-semibold" : ""}`}>
              {shortLabel(m.model)}
            </span>
            <BiasBar value={m.tmaxBias} max={max} />
            <BiasBar value={m.tminBias} max={max} />
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Dot color="var(--eval-cold)" /> predpovedá chladnejšie
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Dot color="var(--eval-warm)" /> predpovedá teplejšie
        </span>
        <span>hodnoty v °C</span>
      </p>
    </div>
  );
}

function StationHeatmap({
  stations,
  models,
  metric,
}: {
  stations: ForecastEval["byStation"];
  models: string[];
  metric: Metric;
}) {
  const { get, digits, unit } = METRICS[metric];
  const all = stations.flatMap((s) => s.models.map(get)).filter((v): v is number => v != null);
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  /** 0 = najlepšia, 1 = najhoršia bunka tabuľky */
  const badness = (v: number) => {
    if (hi === lo) return 0;
    const t = (v - lo) / (hi - lo);
    return metric === "score" ? 1 - t : t;
  };
  return (
    <>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[color-mix(in_oklab,var(--card)_40%,var(--background))] p-1 text-left font-medium text-muted-foreground"
              >
                Stanica
              </th>
              {models.map((id) => (
                <th
                  key={id}
                  scope="col"
                  className="p-1 text-center align-bottom font-medium text-muted-foreground"
                >
                  {shortLabel(id)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stations.map((s) => {
              const values = new Map(s.models.map((m) => [m.model, get(m)]));
              const row = [...values.values()].filter((v): v is number => v != null);
              const best = metric === "score" ? Math.max(...row) : Math.min(...row);
              return (
                <tr key={s.stationId}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-32 truncate bg-[color-mix(in_oklab,var(--card)_40%,var(--background))] p-1 pr-2 text-left font-medium"
                  >
                    {s.name}
                  </th>
                  {models.map((id) => {
                    const v = values.get(id);
                    const top = v != null && v === best;
                    return (
                      <td
                        key={id}
                        title={`${s.name} · ${modelLabel(id)}: ${show(v, metric)}`}
                        className={`rounded p-1 text-center tabular-nums ${top ? "font-bold outline outline-2 -outline-offset-2 outline-foreground" : ""}`}
                        style={
                          v == null
                            ? undefined
                            : {
                                background: `color-mix(in oklab, var(--eval-warm) ${Math.round(4 + badness(v) * 46)}%, var(--card))`,
                              }
                        }
                      >
                        {v == null ? "–" : num(v, digits)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Sýtejšia červená = {metric === "score" ? "nižšia známka" : `väčšia chyba (v${unit})`}.
        Rámček = najlepší model na stanici.
      </p>
    </>
  );
}

/** Grafy porovnania modelov; veličinu prepína spoločný prepínač. */
export default function ForecastEvalCharts({ data }: { data: ForecastEval }) {
  const [metric, setMetric] = useState<Metric>("score");
  const [picked, setPicked] = useState<string | null>(null);
  const ids = data.overall.map((m) => m.model);
  const pick =
    picked && ids.includes(picked) ? picked : (ids.find((id) => id !== MEAN_MODEL) ?? "");
  const hasMean = ids.includes(MEAN_MODEL);
  const { title } = METRICS[metric];
  const better = metric === "score" ? "viac je lepšie" : "menej je lepšie";
  // stĺpce mapy majú stále poradie podľa celkovej známky, priemer je prvý
  const columns = [...(hasMean ? [MEAN_MODEL] : []), ...ids.filter((id) => id !== MEAN_MODEL)];

  return (
    <section className={`mt-6 ${COLORS}`} aria-label="Porovnanie modelov v grafoch">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">Porovnanie modelov</h2>
        <Toggle<Metric>
          label="Veličina v grafoch"
          value={metric}
          onChange={setMetric}
          options={(Object.keys(METRICS) as Metric[]).map((k) => ({
            value: k,
            label: METRICS[k].label,
          }))}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Zvýraznený model
          <select
            value={pick}
            onChange={(e) => setPicked(e.target.value)}
            className="rounded-lg border border-border/60 bg-background px-2 py-1.5 text-foreground"
          >
            {ids
              .filter((id) => id !== MEAN_MODEL)
              .map((id) => (
                <option key={id} value={id}>
                  {shortLabel(id)}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <Card title={`${title} – ${better}`}>
          <RankBars models={data.overall} metric={metric} pick={pick} onPick={setPicked} />
          <p className="mt-2 text-xs text-muted-foreground">
            Kliknutím na model ho zvýrazníš aj v ostatných grafoch.
          </p>
        </Card>
        <Card title={`Vývoj po dňoch – ${title.toLowerCase()}`}>
          {data.byDay.length < 2 ? (
            <p className="text-sm text-muted-foreground">
              Vývoj sa ukáže, keď budú vyhodnotené aspoň dva dni.
            </p>
          ) : (
            <>
              <Trend byDay={data.byDay} models={ids} metric={metric} pick={pick} />
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {hasMean && (
                  <span className="inline-flex items-center gap-1.5">
                    <Dot color="var(--eval-mean)" /> Priemer modelov
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Dot color="var(--eval-pick)" /> {modelLabel(pick)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Dot color={OTHER} /> ostatné modely
                </span>
              </p>
            </>
          )}
        </Card>
      </div>

      <StationTrend series={data.series} metric={metric} pick={pick} />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <RainBars models={data.overall} />
        <ErrorShares errors={data.errors} metric={metric} />
      </div>

      <Card title="Predpovedá model teplejšie alebo chladnejšie?" className="mt-4">
        <BiasChart models={data.overall} />
      </Card>

      <StationMap stations={data.byStation} metric={metric} pick={pick} />

      <Card title={`Stanice a modely – ${title.toLowerCase()}`} className="mt-4">
        <StationHeatmap stations={data.byStation} models={columns} metric={metric} />
      </Card>

      <WeatherTable weather={data.weather} models={columns} />
    </section>
  );
}
