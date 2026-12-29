import { Link } from "@tanstack/react-router";
import { dirLabel } from "@/lib/wind-dir";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StationRecords from "@/components/StationRecords";
import TempTrend from "@/components/TempTrend";
import { useStationTrends } from "@/hooks/useStationTrends";
import type { StationReading } from "@/lib/station-types";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";

const StationHistoryChart = lazyRetry(() => import("@/components/StationHistoryChart"));

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-background/50 px-2 py-1.5">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

/** Detail meteostanice: aktuálne hodnoty, priebeh za 24 h a rekordy. */
export default function StationDetailDialog({
  reading,
  open,
  onOpenChange,
  isFavorite,
  onToggleFavorite,
}: {
  reading: StationReading | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  const t = useT();
  const trends = useStationTrends();
  if (!reading) return null;
  const r = reading;
  const trend = trends[r.id];

  const metrics: Array<[string, string]> = [[t("map.station.temp"), `${fmtC(r.temp)}`]];
  if (r.humidity != null) metrics.push([t("map.station.humidity"), `${r.humidity.toFixed(0)} %`]);
  if (r.wind != null)
    metrics.push([
      t("map.station.wind"),
      `${r.wind.toFixed(1)} m/s${r.windDir != null ? ` · ${dirLabel(r.windDir)} (${Math.round(r.windDir)}°)` : ""}`,
    ]);
  if (r.gust != null) metrics.push([t("map.station.gusts"), `${r.gust.toFixed(1)} m/s`]);
  if (r.pressure != null) metrics.push([t("map.station.pressure"), `${r.pressure.toFixed(0)} hPa`]);
  if (r.rain != null) metrics.push([t("map.layer.precip"), `${r.rain.toFixed(1)} mm`]);
  if (r.sunshine != null)
    metrics.push([
      t("map.clouds"),
      r.sunshine >= 30
        ? t("map.station.clear")
        : r.sunshine > 0
          ? t("map.station.partlyCloudy")
          : t("map.station.cloudy"),
    ]);
  if (r.snow != null) metrics.push([t("map.station.snow"), `${r.snow.toFixed(0)} cm`]);
  if (r.alt != null) metrics.push([t("map.station.altitude"), `${r.alt.toFixed(0)} m`]);

  const time = new Intl.DateTimeFormat("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(r.obsTime));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-2 max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] translate-y-0 overflow-y-auto p-4 sm:top-[50%] sm:max-h-[85dvh] sm:w-full sm:max-w-lg sm:-translate-y-1/2 sm:p-6">
        <DialogHeader className="sticky -top-4 z-10 -mx-4 mb-2 bg-background/95 px-4 pb-2 pt-4 backdrop-blur sm:-top-6 sm:-mx-6 sm:px-6 sm:pb-3 sm:pt-6">
          <DialogTitle className="flex flex-wrap items-center gap-2 break-words pr-8 text-left">
            {r.name}
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={
                isFavorite
                  ? t("map.station.removeFavoriteShort")
                  : t("map.station.addFavoriteShort")
              }
              aria-pressed={isFavorite}
              className={
                isFavorite ? "text-amber-400" : "text-muted-foreground hover:text-amber-400"
              }
            >
              <Star className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
            </button>
          </DialogTitle>
          <DialogDescription className="text-left">
            {r.source} · {t("map.station.measuredAt", { time })}
          </DialogDescription>
        </DialogHeader>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t("map.station.currentValues")}</h3>
            <TempTrend delta={trend} withLabel />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {metrics.map(([l, v]) => (
              <Metric key={l} label={l} value={v} />
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{t("map.station.chart24h")}</h3>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-background/50" />}>
            <StationHistoryChart stationId={r.id} />
          </Suspense>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{t("map.station.records")}</h3>
          <StationRecords stationId={r.id} />
          {/^shmu-\d+$/.test(r.id) ? (
            <Link
              to="/rocne-statistiky"
              search={{ stanica: Number(r.id.slice(5)) }}
              className="mt-2 inline-flex min-h-10 items-center text-sm text-primary hover:underline"
            >
              Ročné štatistiky a porovnanie s minulým rokom
            </Link>
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  );
}
