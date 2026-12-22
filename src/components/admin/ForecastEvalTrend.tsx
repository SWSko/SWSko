import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Dot } from "@/components/admin/StatsBits";
import {
  AXIS_TICK,
  METRICS,
  OTHER,
  shortDay,
  shortLabel,
  show,
  sortBy,
  type Metric,
} from "@/components/admin/forecast-eval-bits";
import { modelLabel, type ForecastEval } from "@/lib/forecast-eval";

/** Vývoj po dňoch; `colors` určuje zvýraznené modely, ostatné sú tenké a sivé. */
export default function ForecastEvalTrend({
  byDay,
  models,
  metric,
  colors,
}: {
  byDay: ForecastEval["byDay"];
  models: string[];
  metric: Metric;
  colors: Record<string, string>;
}) {
  const { get } = METRICS[metric];
  if (byDay.length < 2)
    return (
      <p className="text-sm text-muted-foreground">
        Vývoj sa ukáže, keď budú vyhodnotené aspoň dva dni.
      </p>
    );
  const rows = [...byDay].reverse().map((d) => ({
    date: d.date,
    ...Object.fromEntries(d.models.map((m) => [m.model, get(m)])),
  })) as Array<{ date: string } & Record<string, number | null | string>>;
  // zvýraznené čiary sa kreslia posledné, aby boli navrchu
  const order = [...models].sort((a, b) => Number(a in colors) - Number(b in colors));
  return (
    <>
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
                    {sortBy(
                      day.models.filter((m) => models.includes(m.model)),
                      metric,
                    ).map((m) => (
                      <p key={m.model} className="flex items-center gap-2">
                        <Dot color={colors[m.model] ?? OTHER} />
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
              const strong = id in colors;
              const color = colors[id] ?? OTHER;
              return (
                <Line
                  key={id}
                  type="linear"
                  dataKey={id}
                  stroke={color}
                  strokeWidth={strong ? 2.5 : 1}
                  dot={rows.length < 15 && strong ? { r: 3, strokeWidth: 0, fill: color } : false}
                  activeDot={strong ? { r: 4 } : false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {models
          .filter((id) => id in colors)
          .map((id) => (
            <span key={id} className="inline-flex items-center gap-1.5">
              <Dot color={colors[id]!} /> {modelLabel(id)}
            </span>
          ))}
        {models.some((id) => !(id in colors)) && (
          <span className="inline-flex items-center gap-1.5">
            <Dot color={OTHER} /> ostatné modely
          </span>
        )}
      </p>
    </>
  );
}
