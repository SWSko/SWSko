import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { getStationHistory } from "@/lib/station-history.functions";

function hour(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

/** Priebeh teploty a nárazov vetra stanice za posledných 24 hodín. */
export default function StationHistoryChart({ stationId }: { stationId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["station-history", stationId],
    queryFn: () => getStationHistory({ data: { stationId } }),
    staleTime: 10 * 60_000,
  });

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-md bg-background/50" />;
  }
  if (!data || data.length < 2) {
    return (
      <p className="text-xs text-muted-foreground">
        História sa práve zbiera — graf sa zobrazí po niekoľkých meraniach.
      </p>
    );
  }

  const points = data.map((p) => ({
    t: hour(p.measured_at),
    temp: p.temp,
    gust: p.gust,
  }));

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 5, right: 8, bottom: 0, left: -20 }}>
          <defs>
            <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.5} />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
          <XAxis dataKey="t" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={32} />
          <YAxis tick={{ fontSize: 10 }} width={38} />
          <Tooltip
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value: number | string, name) =>
              name === "temp" ? [`${value} °C`, "Teplota"] : [`${value} m/s`, "Nárazy"]
            }
          />
          <Area
            type="monotone"
            dataKey="temp"
            stroke="hsl(var(--primary))"
            fill="url(#tempFill)"
            strokeWidth={2}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="gust"
            stroke="hsl(var(--muted-foreground))"
            fill="transparent"
            strokeWidth={1}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
