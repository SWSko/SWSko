import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CHARTS } from "@/lib/station-climate-view";
import { COLOR_A, COLOR_B, fmt, MONTHS } from "@/lib/station-climate-view";

type Values = Array<number | null>;

/** Mesačné hodnoty dvoch radov: teploty čiarou, úhrny stĺpcami. Čísla sú aj v tabuľke pod grafom. */
export default function StationYearChart({
  spec,
  a,
  b,
  labelA,
  labelB,
}: {
  spec: (typeof CHARTS)[number];
  a: Values;
  b: Values | null;
  labelA: string;
  labelB: string | null;
}) {
  const data = MONTHS.map((month, i) => ({ month, a: a[i] ?? null, b: b?.[i] ?? null }));
  const bars = spec.key === "precip" || spec.key === "sun";
  const common = { data, margin: { top: 8, right: 8, bottom: 0, left: -12 } };
  const axes = [
    <CartesianGrid key="g" vertical={false} stroke="currentColor" strokeOpacity={0.12} />,
    <XAxis
      key="x"
      dataKey="month"
      interval={0}
      tick={{ fontSize: 11, fill: "currentColor" }}
      tickLine={false}
      axisLine={false}
    />,
    <YAxis
      key="y"
      tick={{ fontSize: 11, fill: "currentColor" }}
      tickLine={false}
      axisLine={false}
      tickFormatter={(v: number) => fmt(v, 0)}
      width={48}
    />,
    <Tooltip
      key="t"
      cursor={bars ? { fill: "currentColor", fillOpacity: 0.06 } : { strokeOpacity: 0.4 }}
      contentStyle={{
        background: "var(--popover)",
        color: "var(--popover-foreground)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        fontSize: 13,
      }}
      itemStyle={{ color: "var(--popover-foreground)" }}
      formatter={(v) => (v == null ? "–" : `${fmt(Number(v), spec.digits)} ${spec.unit}`)}
    />,
  ];
  return (
    <div className="h-64 w-full text-muted-foreground sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        {bars ? (
          <BarChart {...common} barGap={2} barCategoryGap="22%">
            {axes}
            {labelB ? <Bar dataKey="b" name={labelB} fill={COLOR_B} radius={[4, 4, 0, 0]} /> : null}
            <Bar dataKey="a" name={labelA} fill={COLOR_A} radius={[4, 4, 0, 0]} />
          </BarChart>
        ) : (
          <LineChart {...common}>
            {axes}
            <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.4} />
            {labelB ? (
              <Line dataKey="b" name={labelB} stroke={COLOR_B} strokeWidth={2} dot={{ r: 3 }} />
            ) : null}
            <Line dataKey="a" name={labelA} stroke={COLOR_A} strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
