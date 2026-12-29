import { useMemo, useState } from "react";
import { CloudMoon, Moon } from "lucide-react";
import WeatherChart, { type ChartHour } from "@/components/WeatherChart";
import { useHourlyForecast } from "@/hooks/useHourlyForecast";
import type { CountryCode } from "@/lib/countries";
import type { HourPoint } from "@/lib/hourly-forecast.types";
import { precipType } from "@/lib/district-forecast.data";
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

/** Hodina z Open-Meteo pre graf (7 cm nového snehu ≈ 10 mm vody). */
export function chartHour(h: HourPoint): ChartHour {
  const precip = h.precip ?? 0;
  const snow = Math.min((h.snow ?? 0) / 0.7, precip);
  const freezing = h.code != null && [56, 57, 66, 67].includes(h.code);
  // precipType má hranicu 0,2 mm pre deň; pri hodine rozhoduje pomer snehu
  const scale = Math.max(1, 0.2 / Math.max(precip, 0.1));
  return {
    time: h.time,
    temp: h.temp,
    apparent: h.apparent,
    precip,
    snow,
    snowCm: h.snow ?? 0,
    gust: h.gust,
    prob: h.precipProb,
    type: precip >= 0.1 ? precipType(precip * scale, snow * scale, freezing) : null,
  };
}

/** Hodinová predpoveď pre vybraný okres. */
export default function HourlyForecast({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const { data, isLoading, isError } = useHourlyForecast(okres, country);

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

  const points = useMemo(() => hours.map(chartHour), [hours]);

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

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold">Hodinová predpoveď</h2>
        <div role="group" aria-label="Deň hodinovej predpovede" className="flex flex-wrap gap-1.5">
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
                <span className="text-sm font-bold">{h.temp == null ? "–" : degrees(h.temp)}</span>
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
          Teplota, úhrn zrážok za hodinu (– = bez zrážok) a vietor v km/h (šípka ukazuje, kam fúka).
        </p>
      </div>

      <WeatherChart hours={points} />
      <p className="mt-2 text-xs text-muted-foreground">Zdroj: Open-Meteo.</p>
    </div>
  );
}
