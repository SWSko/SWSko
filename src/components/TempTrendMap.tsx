import { useCallback, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import StationTrendMap, { type ExtraStation, type TrendScale } from "@/components/StationTrendMap";
import type { LegendItem } from "@/components/StationValueMap";
import { getStationTrends } from "@/lib/station-trends.functions";
import { useSkObservations } from "@/hooks/useSkObservations";
import { useNeighborTempTrends } from "@/hooks/useStationTrends";
import { useNeighborStations } from "@/hooks/useNeighborStations";
import { useMapArea } from "@/lib/map-area";
import { neighborKey } from "@/lib/pressure-msl";
import { fmtC } from "@/lib/format-num";
import { useT } from "@/i18n";

/** Modrá = ochladenie, červená = oteplenie (°C za hodinu; hodnoty sú na 0,1). */
const SCALE: TrendScale = [
  [-2.95, "#6366f1"],
  [-0.95, "#3b82f6"],
  [-0.25, "#7dd3fc"],
  [0.25, "#94a3b8"],
  [0.95, "#fdba74"],
  [2.95, "#f97316"],
  [Infinity, "#ef4444"],
];

const LEGEND: LegendItem[] = [
  { color: SCALE[0]![1], label: "−3 °C a viac" },
  { color: SCALE[1]![1], label: "−1 až −2,9 °C" },
  { color: SCALE[2]![1], label: "−0,3 až −0,9 °C" },
  { color: SCALE[3]![1], label: "bez zmeny (±0,2)" },
  { color: SCALE[4]![1], label: "+0,3 až +0,9 °C" },
  { color: SCALE[5]![1], label: "+1 až +2,9 °C" },
  { color: SCALE[6]![1], label: "+3 °C a viac" },
];

const IMAGE = {
  header: "Zmena teploty za poslednú hodinu",
  title: "Teplotná bilancia",
  dialogTitle: "Teplotná bilancia ako obrázok",
  filename: "sws-teplotna-bilancia",
};

/**
 * Teplotná bilancia: zmena teploty na staniciach oproti meraniu spred hodiny.
 * `areaToggle={false}` – výrez prepína nadradená mapa (stránka Teplota).
 */
export default function TempTrendMap({ areaToggle = true }: { areaToggle?: boolean } = {}) {
  const t = useT();
  const fetchTrends = useServerFn(getStationTrends);
  // rovnaký kľúč ako useStationTrends – dáta sa zdieľajú s detailom stanice
  const { data, isPending } = useQuery({
    queryKey: ["station-trends"],
    queryFn: () => fetchTrends(),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const { data: obs } = useSkObservations();
  const [area, setArea] = useMapArea();
  const region = area === "region";
  const neighbors = useNeighborStations(region);
  const neighborTrends = useNeighborTempTrends(region);

  /** susedné stanice vo výreze okolia – kľúč „CZ:<id>“ */
  const extraStations = useMemo(() => {
    const m = new Map<string, ExtraStation & { temp?: number | null }>();
    for (const r of region ? neighbors : []) {
      const key = neighborKey(r);
      if (key && typeof r.lat === "number" && typeof r.lon === "number") {
        m.set(key, { name: r.name, lat: r.lat, lon: r.lon, temp: r.temp });
      }
    }
    return m;
  }, [neighbors, region]);

  const trends = useMemo(
    () => (region ? { ...(data ?? {}), ...neighborTrends } : (data ?? {})),
    [region, data, neighborTrends],
  );

  const temps = useMemo(() => {
    const m = new Map<string, number | null | undefined>((obs ?? []).map((r) => [r.id, r.temp]));
    for (const [key, s] of extraStations) m.set(key, s.temp);
    return m;
  }, [obs, extraStations]);
  const current = useCallback(
    (id: string) => {
      const v = temps.get(id);
      return typeof v === "number" ? fmtC(v) : null;
    },
    [temps],
  );

  return (
    <StationTrendMap
      trends={trends}
      loading={isPending}
      scale={SCALE}
      legend={LEGEND}
      legendTitle={t("map.temptrend.legend")}
      unit="°C"
      empty={t("map.trend.empty")}
      fallLabel={t("map.temptrend.fall")}
      riseLabel={t("map.temptrend.rise")}
      current={current}
      image={IMAGE}
      heatKind="tempTrend"
      area={area}
      onAreaChange={areaToggle ? setArea : undefined}
      extraStations={extraStations}
    />
  );
}
