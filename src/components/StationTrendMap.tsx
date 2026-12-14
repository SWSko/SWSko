import { useMemo } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import StationValueMap, {
  type LegendItem,
  type StationMapPoint,
} from "@/components/StationValueMap";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { fmtDelta, scaleColor } from "@/lib/station-map-format";
import type { StationTrends } from "@/lib/station-trends.functions";

export type TrendScale = ReadonlyArray<readonly [max: number, color: string]>;

/** Súradnice stanice SHMÚ z id „shmu-<ind_kli>“. */
function shmuStation(id: string) {
  const m = /^shmu-(\d+)$/.exec(id);
  return m ? SHMU_STATION_MAP[Number(m[1])] : undefined;
}

/**
 * Mapa zmeny veličiny za poslednú hodinu (bilancia) na staniciach SHMÚ.
 * Farba podľa `scale`, pri každej stanici rozdiel so znamienkom.
 */
export default function StationTrendMap({
  trends,
  loading,
  scale,
  legend,
  legendTitle,
  unit,
  empty,
  fallLabel,
  riseLabel,
  current,
}: {
  trends: StationTrends;
  loading: boolean;
  scale: TrendScale;
  legend: LegendItem[];
  legendTitle: string;
  /** jednotka do detailu stanice, napr. „°C“ */
  unit: string;
  empty: string;
  /** „Najväčší pokles“ / „Najväčšie ochladenie“ */
  fallLabel: string;
  riseLabel: string;
  /** aktuálna hodnota stanice do detailu (napr. „951 hPa“) */
  current?: (id: string) => string | null;
}) {
  const points = useMemo<StationMapPoint[]>(() => {
    const out: StationMapPoint[] = [];
    for (const [id, delta] of Object.entries(trends)) {
      const s = shmuStation(id);
      if (!s) continue;
      const color = scaleColor(scale, delta);
      const now = current?.(id);
      out.push({
        id,
        name: s.name,
        lat: s.lat,
        lon: s.lon,
        color,
        html: `<span style="color:${color};font-weight:800;white-space:nowrap">${fmtDelta(delta)}</span>`,
        value: `${fmtDelta(delta)} ${unit}`,
        sub: now ? `teraz ${now}` : undefined,
        priority: Math.abs(delta),
      });
    }
    return out;
  }, [trends, scale, unit, current]);

  const extremes = useMemo(() => {
    let min: StationMapPoint | null = null;
    let max: StationMapPoint | null = null;
    for (const p of points) {
      const v = trends[p.id]!;
      if (v < 0 && (!min || v < trends[min.id]!)) min = p;
      if (v > 0 && (!max || v > trends[max.id]!)) max = p;
    }
    return { min, max };
  }, [points, trends]);

  return (
    <StationValueMap
      points={points}
      loading={loading}
      empty={empty}
      legend={legend}
      legendTitle={legendTitle}
      iconSize={[48, 22]}
      footer={
        extremes.min || extremes.max ? (
          <div className="flex flex-wrap gap-2 text-xs">
            {extremes.min ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
                <ArrowDown className="h-3.5 w-3.5" style={{ color: extremes.min.color }} />
                {fallLabel}: {extremes.min.value} · {extremes.min.name}
              </span>
            ) : null}
            {extremes.max ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
                <ArrowUp className="h-3.5 w-3.5" style={{ color: extremes.max.color }} />
                {riseLabel}: {extremes.max.value} · {extremes.max.name}
              </span>
            ) : null}
          </div>
        ) : null
      }
    />
  );
}
