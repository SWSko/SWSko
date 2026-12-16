import type { CountryCode } from "@/lib/countries";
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
import { useT } from "@/i18n";

function hour(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}

/** Priebeh teploty a nárazov vetra stanice za posledných 24 hodín. */
export default function StationHistoryChart({
  stationId,
  country = "SK",
  timeZone = "Europe/Bratislava",
}: {
  stationId: string;
  country?: CountryCode;
  timeZone?: string;
}) {
  const t = useT();
  const { data, isLoading } = useQuery({
    queryKey: ["station-history", country, stationId],
    queryFn: () => getStationHistory({ data: { stationId, country } }),
    staleTime: 10 * 60_000,
  });

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-md bg-background/50" />;
  }
  if (!data || data.length < 2) {
    return (
      <p className="text-xs text-muted-foreground">{t("map.station.historyCollectingShort")}</p>
    );
  }

  const points = data.map((p) => ({
    t: hour(p.measured_at, timeZone),
    temp: p.temp,
    gust: p.gust,
  }));

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 5, right: 8, bottom: 0, left: -20 }}>
          <defs>
            <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.45} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
          <XAxis
            dataKey="t"
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            stroke="var(--border)"
            interval="preserveStartEnd"
            minTickGap={32}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            stroke="var(--border)"
            width={38}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value: number | string, name) =>
              name === "temp"
                ? [`${value} °C`, t("map.station.temp")]
                : [`${value} m/s`, t("map.station.gusts")]
            }
          />
          <Area
            type="monotone"
            dataKey="temp"
            stroke="var(--chart-2)"
            fill="url(#tempFill)"
            strokeWidth={2.5}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="gust"
            stroke="var(--chart-5)"
            fill="transparent"
            strokeWidth={2}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
