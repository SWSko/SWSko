import type { CountryCode } from "@/lib/countries";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { lazyRetry } from "@/lib/lazy-retry";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getStationDailyLog } from "@/lib/station-history.functions";
import type { StationReading } from "@/lib/station-types";
import { useT } from "@/i18n";

const StationHistoryChart = lazyRetry(() => import("@/components/StationHistoryChart"));

const DIRS = ["S", "SV", "SV", "V", "JV", "JV", "J", "JZ", "JZ", "Z", "SZ", "SZ"];

function dirLabel(deg: number): string {
  return DIRS[Math.round(deg / 30) % 12]!;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-background/50 px-2 py-1.5">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

export type CountryStation = StationReading & { okres?: string };

/** Detail českej/rakúskej meteostanice: aktuálne hodnoty, 24 h graf a denné záznamy. */
export default function CountryStationDialog({
  station,
  country,
  timeZone,
  open,
  onOpenChange,
}: {
  station: CountryStation | null;
  country: Exclude<CountryCode, "SK">;
  timeZone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const s = station;
  const { data: daily, isLoading: dailyLoading } = useQuery({
    queryKey: ["country-station-daily", country, s?.id],
    enabled: open && !!s,
    staleTime: 30 * 60_000,
    queryFn: () =>
      getStationDailyLog({ data: { stationId: s!.id, country, timeZone } }),
  });

  if (!s) return null;

  const metrics: Array<[string, string]> = [[t("map.station.temp"), `${s.temp.toFixed(1)} °C`]];
  if (s.humidity != null) metrics.push([t("map.station.humidity"), `${s.humidity.toFixed(0)} %`]);
  if (s.wind != null)
    metrics.push([
      t("map.station.wind"),
      `${s.wind.toFixed(1)} m/s${s.windDir != null ? ` · ${dirLabel(s.windDir)}` : ""}`,
    ]);
  if (s.gust != null)
    metrics.push([t("map.station.gusts"), `${s.gust.toFixed(1)} m/s (${Math.round(s.gust * 3.6)} km/h)`]);
  if (s.pressure != null) metrics.push([t("map.station.pressure"), `${s.pressure.toFixed(0)} hPa`]);
  if (s.rain != null) metrics.push([t("map.layer.precip"), `${s.rain.toFixed(1)} mm`]);
  if (s.alt != null) metrics.push([t("map.station.altitude"), `${s.alt.toFixed(0)} m`]);

  const time = new Intl.DateTimeFormat("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(s.obsTime));

  const dayLabel = (iso: string) =>
    new Intl.DateTimeFormat("sk-SK", { day: "numeric", month: "numeric" }).format(
      new Date(`${iso}T12:00:00Z`),
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-2 max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] translate-y-0 overflow-y-auto p-4 sm:top-[50%] sm:max-h-[85dvh] sm:w-full sm:max-w-lg sm:-translate-y-1/2 sm:p-6">
        <DialogHeader className="mb-2">
          <DialogTitle className="break-words pr-8 text-left">{s.name}</DialogTitle>
          <DialogDescription className="text-left">
            {s.source}
            {s.okres ? ` · ${t("map.district")} ${s.okres}` : ""} · {t("map.station.measuredAt", { time })}
          </DialogDescription>
        </DialogHeader>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{t("map.station.currentValues")}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {metrics.map(([l, v]) => (
              <Metric key={l} label={l} value={v} />
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{t("map.station.chart24h")}</h3>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-background/50" />}>
            <StationHistoryChart stationId={s.id} country={country} timeZone={timeZone} />
          </Suspense>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t("map.station.measurementNote30")}
          </p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{t("map.station.dailyRecords7")}</h3>
          {dailyLoading ? (
            <div className="h-24 animate-pulse rounded-md bg-background/50" />
          ) : !daily || daily.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("map.station.historyCollecting")}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2">{t("map.station.day")}</th>
                    <th className="px-3 py-2">{t("map.station.min")}</th>
                    <th className="px-3 py-2">{t("map.station.max")}</th>
                    <th className="px-3 py-2">{t("map.station.gust")}</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.map((r) => (
                    <tr key={r.day} className="border-b border-border/60 last:border-0">
                      <th scope="row" className="px-3 py-1.5 text-left font-medium">
                        {dayLabel(r.day)}
                      </th>
                      <td className="px-3 py-1.5">
                        {r.minTemp != null ? `${r.minTemp.toFixed(1)} °C` : "–"}
                      </td>
                      <td className="px-3 py-1.5">
                        {r.maxTemp != null ? `${r.maxTemp.toFixed(1)} °C` : "–"}
                      </td>
                      <td className="px-3 py-1.5">
                        {r.maxGust != null ? `${Math.round(r.maxGust * 3.6)} km/h` : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
