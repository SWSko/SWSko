import { useCallback, useMemo } from "react";
import StationValueMap, {
  type LegendItem,
  type StationMapPoint,
} from "@/components/StationValueMap";
import StationTrendMap, { type ExtraStation, type TrendScale } from "@/components/StationTrendMap";
import { useSkObservations } from "@/hooks/useSkObservations";
import { useNeighborPressureTrends, useStationPressureTrends } from "@/hooks/useStationTrends";
import { useNeighborStations } from "@/hooks/useNeighborStations";
import { useMapArea } from "@/lib/map-area";
import type { StationReading } from "@/lib/station-types";
import { fmtDelta, hhmmLocal, scaleColor } from "@/lib/station-map-format";
import StationMapImageExport from "@/components/StationMapImageExport";
import type { StationImageSpec } from "@/lib/station-map-image";
import { useT } from "@/i18n";
import { colorAt, pressureStops, type HeatStops } from "@/lib/heat";
import { neighborKey, shmuAltitude, stationMsl } from "@/lib/pressure-msl";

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

const IMAGE = {
  header: "Zmena tlaku vzduchu za poslednú hodinu",
  title: "Tlaková bilancia",
  dialogTitle: "Tlaková bilancia ako obrázok",
  filename: "sws-tlakova-bilancia",
};

/** Farba tlaku na hladine mora – rovnaká škála ako plocha. */
function mslColor(stops: HeatStops, v: number): string {
  const [r, g, b] = colorAt(stops, v);
  return `rgb(${r},${g},${b})`;
}

/** Legenda podľa aktuálnej škály: 5 pásiem. */
function mslLegend(stops: HeatStops): LegendItem[] {
  return stops.slice(0, -1).map(([a], i) => {
    const b = stops[i + 1]![0];
    const label =
      i === 0 ? `pod ${b} hPa` : i === stops.length - 2 ? `${a} hPa a viac` : `${a}–${b} hPa`;
    return { color: mslColor(stops, (a + b) / 2), label };
  });
}

/** zdroje meraní vo výreze okolia (päta obrázka) */
const REGION_SOURCE = "Dáta: SHMÚ, ČHMÚ, GeoSphere, IMGW, HungaroMet";

function hpa(v: number): string {
  return `${Math.round(v)} hPa`;
}

/** Mapa tlaku vzduchu na staniciach SHMÚ: aktuálny tlak alebo tlaková bilancia za hodinu. */
export default function PressureMap({ view }: { view: "now" | "trend" }) {
  const t = useT();
  const { data: obs, isPending: obsPending } = useSkObservations();
  const { data: skTrends, isPending: trendsPending } = useStationPressureTrends();
  const [area, setArea] = useMapArea();
  const region = area === "region";
  const neighbors = useNeighborStations(region);
  const neighborTrends = useNeighborPressureTrends(region);

  /** stanice SR a vo výreze okolia aj susedov – kľúč „shmu-…“ alebo „CZ:…“ */
  const stations = useMemo(() => {
    const out: (StationReading & { key: string })[] = [];
    for (const r of obs ?? []) if (r.source === "SHMÚ") out.push({ ...r, key: r.id });
    for (const r of region ? neighbors : []) {
      const key = neighborKey(r);
      if (key) out.push({ ...r, key });
    }
    return out;
  }, [obs, neighbors, region]);

  const trends = useMemo(
    () => (region ? { ...skTrends, ...neighborTrends } : skTrends),
    [region, skTrends, neighborTrends],
  );

  const extraStations = useMemo(() => {
    const m = new Map<string, ExtraStation>();
    for (const r of stations) {
      if (r.key !== r.id && typeof r.lat === "number" && typeof r.lon === "number") {
        m.set(r.key, { name: r.name, lat: r.lat, lon: r.lon });
      }
    }
    return m;
  }, [stations]);

  /** tlak na stanici a prepočet na hladinu mora (vysoké stanice bez prepočtu) */
  const pressures = useMemo(() => {
    const m = new Map<string, { station: number; msl: number | null; alt?: number }>();
    for (const r of stations) {
      if (typeof r.pressure === "number" && Number.isFinite(r.pressure)) {
        const alt = r.source === "SHMÚ" ? shmuAltitude(r.id) : r.alt;
        m.set(r.key, { station: r.pressure, msl: stationMsl(r), alt });
      }
    }
    return m;
  }, [stations]);

  const stops = useMemo(
    () => pressureStops([...pressures.values()].flatMap((p) => (p.msl == null ? [] : [p.msl]))),
    [pressures],
  );
  const nowLegend = useMemo(() => mslLegend(stops), [stops]);

  const nowPoints = useMemo<StationMapPoint[]>(() => {
    const out: StationMapPoint[] = [];
    for (const r of stations) {
      const p = pressures.get(r.key);
      if (p?.msl == null || typeof r.lat !== "number" || typeof r.lon !== "number") continue;
      const d = trends[r.key];
      const color = mslColor(stops, p.msl);
      out.push({
        id: r.key,
        name: r.name,
        lat: r.lat,
        lon: r.lon,
        color,
        html: `<span style="color:${color};font-weight:800;white-space:nowrap">${Math.round(p.msl)}</span>`,
        value: hpa(p.msl),
        // vyšší tlak má pri prerieďovaní prednosť len mierne – rozhoduje pokrytie územia
        priority: 0,
        sub: [
          // poľské stanice (IMGW) posielajú už prepočítaný tlak
          r.source === "IMGW" || r.source === "Open-Meteo"
            ? null
            : `${t("map.pressure.atStation")} ${hpa(p.station)}${p.alt != null ? ` · ${Math.round(p.alt)} m n. m.` : ""}`,
          typeof d === "number" ? `${t("map.pressure.lastHour")} ${fmtDelta(d)} hPa` : null,
          hhmmLocal(r.obsTime),
        ]
          .filter(Boolean)
          .join(" · "),
      });
    }
    return out;
  }, [stations, pressures, trends, t, stops]);

  const nowHeat = useMemo(
    () => nowPoints.map((p) => ({ lat: p.lat, lon: p.lon, v: pressures.get(p.id)!.msl! })),
    [nowPoints, pressures],
  );

  const current = useCallback(
    (id: string) => {
      const p = pressures.get(id);
      return p == null ? null : hpa(p.msl ?? p.station);
    },
    [pressures],
  );

  const nowSpec = useMemo<StationImageSpec | null>(() => {
    if (!nowPoints.length) return null;
    // pod mapou najväčšie zmeny za hodinu (pokles má prednosť pred rastom)
    // karty len zo slovenských staníc
    const withTrend = nowPoints.filter(
      (p) => p.id.startsWith("shmu-") && typeof trends[p.id] === "number",
    );
    const falls = withTrend
      .filter((p) => trends[p.id]! < 0)
      .sort((a, b) => trends[a.id]! - trends[b.id]!)
      .slice(0, 6);
    const rises = withTrend
      .filter((p) => trends[p.id]! > 0)
      .sort((a, b) => trends[b.id]! - trends[a.id]!)
      .slice(0, 6);
    const changes = falls.length ? falls : rises;
    return {
      header: region ? "Tlak vzduchu na Slovensku a v okolí" : "Tlak vzduchu na staniciach SHMÚ",
      title: "Tlak vzduchu",
      subtitle: "Prepočítaný na hladinu mora (hPa) · bez staníc nad 1 200 m",
      accent: "#a78bfa",
      points: nowPoints.map((p) => ({
        lat: p.lat,
        lon: p.lon,
        text: String(Math.round(pressures.get(p.id)!.msl!)),
        color: p.color,
      })),
      legend: nowLegend,
      legendTitle: t("map.pressure.mslLegend"),
      heat: { kind: "pressure", points: nowHeat, unit: "hPa", stops },
      cardsTitle: falls.length
        ? "Najväčší pokles tlaku za hodinu"
        : rises.length
          ? "Najväčší rast tlaku za hodinu"
          : undefined,
      cards: changes.map((p) => ({
        name: p.name,
        value: `${fmtDelta(trends[p.id]!)} hPa · ${p.value}`,
        color: scaleColor(SCALE, trends[p.id]!),
      })),
      filename: "sws-tlak",
      area,
      source: region ? REGION_SOURCE : undefined,
    };
  }, [nowPoints, nowHeat, pressures, trends, t, nowLegend, stops, area, region]);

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
        image={IMAGE}
        heatKind="pressureTrend"
        area={area}
        onAreaChange={setArea}
        extraStations={extraStations}
      />
    );
  }

  return (
    <StationValueMap
      points={nowPoints}
      loading={obsPending}
      empty={t("map.pressure.empty")}
      iconSize={[44, 22]}
      legend={nowLegend}
      legendTitle={t("map.pressure.mslLegend")}
      heat={{ kind: "pressure", points: nowHeat, stops }}
      area={area}
      onAreaChange={setArea}
      exportButton={<StationMapImageExport spec={nowSpec} dialogTitle="Tlak vzduchu ako obrázok" />}
      footer={<p className="text-xs text-muted-foreground">{t("map.pressure.stationLevel")}</p>}
    />
  );
}
