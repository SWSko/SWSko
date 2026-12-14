import { useCallback, useMemo } from "react";
import StationValueMap, {
  type LegendItem,
  type StationMapPoint,
} from "@/components/StationValueMap";
import StationTrendMap, { type TrendScale } from "@/components/StationTrendMap";
import { useSkObservations } from "@/hooks/useSkObservations";
import { useStationPressureTrends } from "@/hooks/useStationTrends";
import { fmtDelta, hhmmLocal } from "@/lib/station-map-format";
import { useT } from "@/i18n";

/** Pokles tlaku = teplé farby, rast = studené (hPa za hodinu; hodnoty sú na 0,1). */
const SCALE: TrendScale = [
  [-1.95, "#ef4444"],
  [-0.95, "#f97316"],
  [-0.45, "#fbbf24"],
  [0.45, "#94a3b8"],
  [0.95, "#7dd3fc"],
  [1.95, "#3b82f6"],
  [Infinity, "#6366f1"],
];

const LEGEND: LegendItem[] = [
  { color: SCALE[0]![1], label: "pokles 2 hPa a viac" },
  { color: SCALE[1]![1], label: "pokles 1–1,9 hPa" },
  { color: SCALE[2]![1], label: "pokles 0,5–0,9 hPa" },
  { color: SCALE[3]![1], label: "bez zmeny (±0,4)" },
  { color: SCALE[4]![1], label: "rast 0,5–0,9 hPa" },
  { color: SCALE[5]![1], label: "rast 1–1,9 hPa" },
  { color: SCALE[6]![1], label: "rast 2 hPa a viac" },
];

const NOW_COLOR = "var(--foreground)";

function hpa(v: number): string {
  return `${Math.round(v)} hPa`;
}

/** Mapa tlaku vzduchu na staniciach SHMÚ: aktuálny tlak alebo tlaková bilancia za hodinu. */
export default function PressureMap({ view }: { view: "now" | "trend" }) {
  const t = useT();
  const { data: obs, isPending: obsPending } = useSkObservations();
  const { data: trends, isPending: trendsPending } = useStationPressureTrends();

  const pressures = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of obs ?? []) {
      if (r.source === "SHMÚ" && typeof r.pressure === "number" && Number.isFinite(r.pressure)) {
        m.set(r.id, r.pressure);
      }
    }
    return m;
  }, [obs]);

  const nowPoints = useMemo<StationMapPoint[]>(() => {
    const out: StationMapPoint[] = [];
    for (const r of obs ?? []) {
      const p = pressures.get(r.id);
      if (p == null || typeof r.lat !== "number" || typeof r.lon !== "number") continue;
      const d = trends[r.id];
      out.push({
        id: r.id,
        name: r.name,
        lat: r.lat,
        lon: r.lon,
        color: NOW_COLOR,
        html: `<span style="color:${NOW_COLOR};font-weight:700;white-space:nowrap">${Math.round(p)}</span>`,
        value: hpa(p),
        sub: [
          typeof d === "number" ? `${t("map.pressure.lastHour")} ${fmtDelta(d)} hPa` : null,
          hhmmLocal(r.obsTime),
        ]
          .filter(Boolean)
          .join(" · "),
      });
    }
    return out;
  }, [obs, pressures, trends, t]);

  const current = useCallback(
    (id: string) => {
      const p = pressures.get(id);
      return p == null ? null : hpa(p);
    },
    [pressures],
  );

  if (view === "trend") {
    return (
      <StationTrendMap
        trends={trends}
        loading={trendsPending}
        scale={SCALE}
        legend={LEGEND}
        legendTitle={t("map.pressure.trendLegend")}
        unit="hPa"
        empty={t("map.trend.empty")}
        fallLabel={t("map.pressure.fall")}
        riseLabel={t("map.pressure.rise")}
        current={current}
      />
    );
  }

  return (
    <StationValueMap
      points={nowPoints}
      loading={obsPending}
      empty={t("map.pressure.empty")}
      iconSize={[44, 22]}
      footer={<p className="text-xs text-muted-foreground">{t("map.pressure.stationLevel")}</p>}
    />
  );
}
