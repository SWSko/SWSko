import { dirLabel } from "@/lib/wind-dir";
import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets, Gauge, Sun, Thermometer, Waves, Wind } from "lucide-react";
import { getHourlyForecast } from "@/lib/hourly-forecast.functions";
import { forecastPoint } from "@/lib/district-lookup";
import type { CountryCode } from "@/lib/countries";
import { fetchHourlyForecast } from "@/lib/hourly-forecast.data";
import type { HourlyForecast as HourlyForecastData } from "@/lib/hourly-forecast.types";
import { fmtC } from "@/lib/format-num";

function hourLabel(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

function fmt(value: number | null | undefined, unit: string, digits = 0): string {
  if (value == null) return "–";
  return `${value.toFixed(digits)} ${unit}`;
}

function uvLabel(uv: number | null): string {
  if (uv == null) return "–";
  const level =
    uv < 3 ? "nízky" : uv < 6 ? "stredný" : uv < 8 ? "vysoký" : uv < 11 ? "veľmi vysoký" : "extrémny";
  return `${uv.toFixed(0)} · ${level}`;
}

type Tile = { icon: typeof Thermometer; label: string; value: string; hint?: string };

/** Hodinová predpoveď a rozšírené aktuálne podmienky pre vybraný okres. */
export default function HourlyForecast({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const fetchHourly = useServerFn(getHourlyForecast);

  const { data, isLoading, isError } = useQuery<HourlyForecastData>({
    queryKey: ["hourly-forecast", country, okres],
    queryFn: async () => {
      try {
        return await fetchHourly({ data: { okres, country } });
      } catch {
        const center = forecastPoint(country, okres);
        if (!center) throw new Error("Okres sa nenašiel.");
        return fetchHourlyForecast(center);
      }
    },
    staleTime: 10 * 60_000,
    retry: 1,
  });

  const points = useMemo(
    () =>
      (data?.hours ?? []).map((h) => ({
        label: hourLabel(h.time),
        temp: h.temp,
        apparent: h.apparent,
        prob: h.precipProb,
        precip: h.precip,
        gust: h.gust,
      })),
    [data],
  );

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-xl border border-border bg-card/40" />;
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-border bg-card/60 p-6 text-sm text-muted-foreground">
        Hodinovú predpoveď sa nepodarilo načítať.
      </div>
    );
  }

  const c = data.current;
  const tiles: Tile[] = [
    {
      icon: Thermometer,
      label: "Pocitová teplota",
      value: fmt(c.apparent, "°C"),
      hint: c.temp == null ? undefined : `nameraná ${fmt(c.temp, "°C")}`,
    },
    { icon: Droplets, label: "Vlhkosť", value: fmt(c.humidity, "%") },
    { icon: Waves, label: "Rosný bod", value: fmt(c.dewPoint, "°C") },
    { icon: Gauge, label: "Tlak", value: fmt(c.pressure, "hPa") },
    { icon: Sun, label: "UV index", value: uvLabel(c.uvIndex), hint: "maximum dňa" },
    {
      icon: Wind,
      label: "Vietor",
      value: `${fmt(c.wind, "km/h")}${c.windDir != null ? ` ${dirLabel(c.windDir)}` : ""}`,
      hint: `nárazy ${fmt(c.gust, "km/h")}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-3 text-lg font-semibold">Aktuálne podmienky v okrese {data.okres}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {tiles.map((tile) => (
            <div key={tile.label} className="rounded-xl border border-border bg-card/60 p-3">
              <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                <tile.icon className="h-3.5 w-3.5" aria-hidden />
                {tile.label}
              </p>
              <p className="mt-1.5 text-lg font-bold">{tile.value}</p>
              {tile.hint ? (
                <p className="text-xs text-muted-foreground">{tile.hint}</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Hodinová predpoveď na 24 hodín</h2>
        <div className="rounded-xl border border-border bg-card/60 p-3 pr-4">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  interval={2}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="temp"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  unit="°"
                />
                <YAxis
                  yAxisId="prob"
                  orientation="right"
                  domain={[0, 100]}
                  hide
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: number | string, name: string) => {
                    const n = typeof value === "number" ? value : Number(value);
                    if (name === "Zrážky") return [`${n.toFixed(1)} mm`, name];
                    if (name === "Pravdepodobnosť") return [`${n.toFixed(0)} %`, name];
                    if (name === "Nárazy") return [`${n.toFixed(0)} km/h`, name];
                    return [`${fmtC(n)}`, name];
                  }}
                />
                <Bar
                  yAxisId="prob"
                  dataKey="prob"
                  name="Pravdepodobnosť"
                  fill="var(--primary)"
                  opacity={0.22}
                  radius={[4, 4, 0, 0]}
                />
                <Area
                  yAxisId="temp"
                  type="monotone"
                  dataKey="apparent"
                  name="Pocitová"
                  stroke="var(--muted-foreground)"
                  fill="var(--muted-foreground)"
                  fillOpacity={0.08}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temp"
                  name="Teplota"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Plná čiara je teplota, čiarkovaná pocitová teplota, stĺpce ukazujú pravdepodobnosť zrážok.
            Zdroj: Open-Meteo.
          </p>
        </div>
      </div>
    </div>
  );
}
