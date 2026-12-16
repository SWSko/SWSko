import { dirLabel } from "@/lib/wind-dir";
import { useMemo, useState } from "react";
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
import { CloudMoon, Droplets, Gauge, Moon, Sun, Thermometer, Waves, Wind } from "lucide-react";
import { forecastPoint } from "@/lib/district-lookup";
import type { CountryCode } from "@/lib/countries";
import { fetchHourlyForecast } from "@/lib/hourly-forecast.data";
import type { HourlyForecast as HourlyForecastData } from "@/lib/hourly-forecast.types";
import { fmtC } from "@/lib/format-num";
import { weatherCodeInfo } from "@/lib/weather-code";

/** Časy sú už v pásme Europe/Bratislava („2026-12-12T14:00“) – hodinu berieme priamo z textu. */
const hourLabel = (iso: string): string => iso.slice(11, 16);

function dayName(date: string, offset: number): string {
  if (offset === 1) return "Zajtra";
  const wd = new Date(`${date}T12:00:00`).toLocaleDateString("sk-SK", { weekday: "long" });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}`;
}

const comma = (v: number, digits = 0) => v.toFixed(digits).replace(".", ",");

/** Celé stupne s typografickým mínusom; −0,4 je 0, nie „−0“. */
function degrees(v: number): string {
  const r = Math.round(v);
  return r < 0 ? `−${-r}°` : `${r}°`;
}

/** Ikona hodiny: v noci mesiac namiesto slnka. */
function hourIcon(code: number | null, isDay: boolean | undefined) {
  const info = weatherCodeInfo(code);
  if (!info || isDay !== false || code == null || code > 2) return info;
  return { Icon: code === 0 ? Moon : CloudMoon, label: info.label };
}

/** Šípka ukazujúca, kam vietor fúka. */
function WindArrow({ deg }: { deg: number }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      style={{ transform: `rotate(${(deg + 180) % 360}deg)` }}
      className="shrink-0"
      aria-hidden
    >
      <path d="M6 0.5 L10 8 L6 6.2 L2 8 Z" fill="currentColor" />
    </svg>
  );
}

function fmt(value: number | null | undefined, unit: string, digits = 0): string {
  if (value == null) return "–";
  return `${value.toFixed(digits)} ${unit}`;
}

function uvLabel(uv: number | null): string {
  if (uv == null) return "–";
  const level =
    uv < 3
      ? "nízky"
      : uv < 6
        ? "stredný"
        : uv < 8
          ? "vysoký"
          : uv < 11
            ? "veľmi vysoký"
            : "extrémny";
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
  const { data, isLoading, isError } = useQuery<HourlyForecastData>({
    queryKey: ["hourly-forecast", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      const center = forecastPoint(country, okres);
      if (!center) throw new Error("Okres sa nenašiel.");
      return fetchHourlyForecast(center);
    },
    staleTime: 10 * 60_000,
    retry: 1,
  });

  /** "now" = najbližších 24 hodín, inak dátum vybraného dňa */
  const [day, setDay] = useState("now");

  const dayOptions = useMemo(() => {
    const dates = [...new Set((data?.upcoming ?? []).map((h) => h.time.slice(0, 10)))];
    return [
      { key: "now", label: "Najbližších 24 h" },
      ...dates.slice(1).map((date, i) => ({ key: date, label: dayName(date, i + 1) })),
    ];
  }, [data]);
  const selected = dayOptions.some((o) => o.key === day) ? day : "now";

  const hours = useMemo(() => {
    if (!data) return [];
    return selected === "now"
      ? data.hours
      : data.upcoming.filter((h) => h.time.startsWith(selected));
  }, [data, selected]);

  const points = useMemo(
    () =>
      hours.map((h) => ({
        label: hourLabel(h.time),
        temp: h.temp,
        apparent: h.apparent,
        prob: h.precipProb,
        precip: h.precip,
        gust: h.gust,
      })),
    [hours],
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
    <div className="min-w-0 space-y-6">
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
              {tile.hint ? <p className="text-xs text-muted-foreground">{tile.hint}</p> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-lg font-semibold">Hodinová predpoveď</h2>
          <div
            role="group"
            aria-label="Deň hodinovej predpovede"
            className="flex flex-wrap gap-1.5"
          >
            {dayOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={o.key === selected}
                onClick={() => setDay(o.key)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  o.key === selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mb-3 overflow-x-auto rounded-xl border border-border bg-card/60">
          <ol className="flex w-max divide-x divide-border/50" aria-label="Predpoveď po hodinách">
            {hours.map((h) => {
              const info = hourIcon(h.code, h.isDay);
              const wet = (h.precip ?? 0) >= 0.1;
              return (
                <li
                  key={h.time}
                  className="flex w-[4.25rem] shrink-0 flex-col items-center gap-1 px-1 py-2.5 text-center"
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    {hourLabel(h.time)}
                  </span>
                  {info ? (
                    <info.Icon className="h-5 w-5 text-primary" aria-label={info.label} />
                  ) : (
                    <span className="h-5" />
                  )}
                  <span className="text-sm font-bold">
                    {h.temp == null ? "–" : degrees(h.temp)}
                  </span>
                  <span
                    className={`text-[11px] leading-tight ${wet ? "font-semibold text-sky-300" : "text-muted-foreground/60"}`}
                  >
                    {wet ? `${comma(h.precip!, 1)} mm` : "–"}
                  </span>
                  <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                    {h.windDir != null ? <WindArrow deg={h.windDir} /> : null}
                    {h.wind == null ? "–" : comma(h.wind)}
                    <span className="sr-only"> km/h</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="border-t border-border/50 px-3 py-1.5 text-[11px] text-muted-foreground">
            Teplota, úhrn zrážok za hodinu (– = bez zrážok) a vietor v km/h (šípka ukazuje, kam
            fúka).
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/60 p-3 pr-4">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 8, right: -8, bottom: 6, left: -18 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  // len celé hodiny („03“) po troch hodinách – celé časy sa na telefóne zlievali
                  tickFormatter={(v: string) => v.slice(0, 2)}
                  interval={2}
                  tickMargin={8}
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
                <YAxis yAxisId="prob" orientation="right" domain={[0, 100]} hide />
                <YAxis
                  yAxisId="mm"
                  orientation="right"
                  // stĺpce zaberú najviac spodnú tretinu, aby neprekrývali krivku teploty
                  domain={[0, (max: number) => Math.max(3, Math.ceil(max * 3))]}
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  unit=" mm"
                  width={48}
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
                  yAxisId="mm"
                  dataKey="precip"
                  name="Zrážky"
                  fill="var(--primary)"
                  opacity={0.45}
                  radius={[4, 4, 0, 0]}
                />
                {/* neviditeľná čiara – pravdepodobnosť sa ukáže len v bubline */}
                <Line
                  yAxisId="prob"
                  dataKey="prob"
                  name="Pravdepodobnosť"
                  stroke="transparent"
                  strokeWidth={0}
                  dot={false}
                  activeDot={false}
                  legendType="none"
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
            Plná čiara je teplota, čiarkovaná pocitová teplota, stĺpce ukazujú úhrn zrážok v mm za
            hodinu (pravá os), dole sú hodiny. Zdroj: Open-Meteo.
          </p>
        </div>
      </div>
    </div>
  );
}
