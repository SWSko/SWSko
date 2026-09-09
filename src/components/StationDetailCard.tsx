import { Star } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Suspense, useState } from "react";
import TempTrend from "@/components/TempTrend";
import { useStationTrends } from "@/hooks/useStationTrends";
import type { StationReading } from "@/lib/observations.functions";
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

/** Detailná kartička obľúbenej stanice so všetkými dostupnými veličinami. */
export default function StationDetailCard({
  r,
  onToggle,
}: {
  r: StationReading;
  onToggle: () => void;
}) {
  const t = useT();
  const [showChart, setShowChart] = useState(false);
  const trends = useStationTrends();
  const trend = trends[r.id];
  const metrics: Array<[string, string]> = [];
  if (r.humidity != null) metrics.push([t("map.station.humidity"), `${r.humidity.toFixed(0)} %`]);
  if (r.wind != null)
    metrics.push([
      t("map.station.wind"),
      `${r.wind.toFixed(1)} m/s${r.windDir != null ? ` · ${dirLabel(r.windDir)}` : ""}`,
    ]);
  if (r.gust != null) metrics.push([t("map.station.gusts"), `${r.gust.toFixed(1)} m/s`]);
  if (r.pressure != null) metrics.push([t("map.station.pressure"), `${r.pressure.toFixed(0)} hPa`]);
  if (r.rain != null) metrics.push([t("map.layer.precip"), `${r.rain.toFixed(1)} mm`]);
  if (r.sunshine != null)
    metrics.push([
      t("map.clouds"),
      r.sunshine >= 30 ? t("map.station.clear") : r.sunshine > 0 ? t("map.station.partlyCloudy") : t("map.station.cloudy"),
    ]);
  if (r.snow != null) metrics.push([t("map.station.snow"), `${r.snow.toFixed(0)} cm`]);

  return (
    <article className="rounded-lg border border-border bg-background/40 p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{r.name}</h3>
          <p className="text-xs text-muted-foreground">{r.source}</p>
          <TempTrend delta={trend} compact className="mt-0.5" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-foreground">{r.temp.toFixed(1)}°C</span>
          <button
            type="button"
            onClick={onToggle}
            aria-label={t("map.station.removeFavorite", { name: r.name })}
            className="text-amber-400 hover:text-amber-300"
          >
            <Star className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>
      {metrics.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map(([l, v]) => (
            <Metric key={l} label={l} value={v} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("map.station.noOtherMetrics")}</p>
      )}

      <button
        type="button"
        onClick={() => setShowChart((v) => !v)}
        className="mt-2 text-xs font-medium text-primary hover:underline"
        aria-expanded={showChart}
      >
        {showChart ? t("map.station.hideChart") : t("map.station.showChart")}
      </button>
      {showChart && (
        <div className="mt-2">
          <Suspense fallback={<div className="h-32 animate-pulse rounded-md bg-background/50" />}>
            <StationHistoryChart stationId={r.id} />
          </Suspense>
        </div>
      )}
    </article>
  );
}
