import { useMemo } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import StationValueMap, {
  type LegendItem,
  type StationMapPoint,
} from "@/components/StationValueMap";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { fmtDelta, scaleColor } from "@/lib/station-map-format";
import type { StationTrends } from "@/lib/station-trends.functions";
import StationMapImageExport from "@/components/StationMapImageExport";
import type { StationImageSpec } from "@/lib/station-map-image";
import type { HeatKind } from "@/lib/heat";
import type { MapArea } from "@/lib/map-area";

/** Stanica mimo katalógu SHMÚ (susedné krajiny) – názov a poloha. */
export type ExtraStation = { name: string; lat: number; lon: number };

/** Texty obrázka na stiahnutie. */
export type TrendImageText = {
  header: string;
  title: string;
  dialogTitle: string;
  filename: string;
};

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
  image,
  heatKind,
  area = "sk",
  onAreaChange,
  extraStations,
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
  image: TrendImageText;
  /** farebná plocha zo zmien (Body / Plocha) */
  heatKind?: HeatKind;
  area?: MapArea;
  onAreaChange?: (a: MapArea) => void;
  /** stanice susedných krajín podľa kľúča v `trends` */
  extraStations?: Map<string, ExtraStation>;
}) {
  const points = useMemo<StationMapPoint[]>(() => {
    const out: StationMapPoint[] = [];
    for (const [id, delta] of Object.entries(trends)) {
      const s = shmuStation(id) ?? extraStations?.get(id);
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
  }, [trends, scale, unit, current, extraStations]);

  const skPoints = useMemo(() => points.filter((p) => p.id.startsWith("shmu-")), [points]);

  const extremes = useMemo(() => {
    let min: StationMapPoint | null = null;
    let max: StationMapPoint | null = null;
    // extrémy a karty len zo slovenských staníc
    for (const p of skPoints) {
      const v = trends[p.id]!;
      if (v < 0 && (!min || v < trends[min.id]!)) min = p;
      if (v > 0 && (!max || v > trends[max.id]!)) max = p;
    }
    return { min, max };
  }, [skPoints, trends]);

  const heatPoints = useMemo(
    () => points.map((p) => ({ lat: p.lat, lon: p.lon, v: trends[p.id]! })),
    [points, trends],
  );

  const spec = useMemo<StationImageSpec | null>(() => {
    if (!points.length) return null;
    const byDelta = [...skPoints].sort((a, b) => trends[a.id]! - trends[b.id]!);
    const falls = byDelta.filter((p) => trends[p.id]! < 0).slice(0, 3);
    const rises = byDelta
      .filter((p) => trends[p.id]! > 0)
      .slice(-3)
      .reverse();
    const strongest = [extremes.min, extremes.max]
      .filter((p): p is StationMapPoint => !!p)
      .sort((a, b) => Math.abs(trends[b.id]!) - Math.abs(trends[a.id]!))[0];
    return {
      header: image.header,
      title: image.title,
      subtitle:
        [
          extremes.min ? `${fallLabel} ${extremes.min.value} · ${extremes.min.name}` : null,
          extremes.max ? `${riseLabel} ${extremes.max.value} · ${extremes.max.name}` : null,
        ]
          .filter(Boolean)
          .join("   ·   ") || "Bez výraznej zmeny za poslednú hodinu",
      accent: strongest?.color ?? "#94a3b8",
      points: points.map((p) => ({
        lat: p.lat,
        lon: p.lon,
        text: fmtDelta(trends[p.id]!),
        color: p.color,
        priority: p.priority,
      })),
      legend,
      legendTitle,
      cardsTitle:
        falls.length || rises.length ? `${fallLabel} a ${riseLabel.toLowerCase()}` : undefined,
      cards: [...falls, ...rises].map((p) => ({ name: p.name, value: p.value, color: p.color })),
      filename: image.filename,
      area,
      source: area === "region" ? "Dáta: SHMÚ, ČHMÚ, GeoSphere, IMGW, HungaroMet" : undefined,
      heat: heatKind ? { kind: heatKind, points: heatPoints, unit: unit } : undefined,
    };
  }, [
    points,
    trends,
    extremes,
    image,
    legend,
    legendTitle,
    fallLabel,
    riseLabel,
    heatKind,
    heatPoints,
    unit,
    skPoints,
    area,
  ]);

  return (
    <StationValueMap
      points={points}
      loading={loading}
      empty={empty}
      legend={legend}
      legendTitle={legendTitle}
      iconSize={[48, 22]}
      heat={heatKind ? { kind: heatKind, points: heatPoints } : undefined}
      area={area}
      onAreaChange={onAreaChange}
      exportButton={<StationMapImageExport spec={spec} dialogTitle={image.dialogTitle} />}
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
