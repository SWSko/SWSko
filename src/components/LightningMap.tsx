import { MapActionBar } from "@/components/MapActions";
import { logError } from "@/lib/log-error";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  GeoJSON,
  CircleMarker,
  Circle,
  Polygon as MapPolygon,
  Tooltip,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE, isNearFeatures } from "@/lib/geo-utils";
import type { Feature, FeatureCollection, Polygon as GeoPolygon, MultiPolygon } from "geojson";
import { Zap } from "lucide-react";
import { useLightning, type Strike } from "@/hooks/useLightning";
import { listStrikeHistory } from "@/lib/lightning.functions";
import { useQuery } from "@tanstack/react-query";
import MapTimeline from "@/components/MapTimeline";
import { FitArea, MapAreaToggle, RegionBackdrop } from "@/components/MapArea";
import { inRegion, mapAspectClass, useMapArea, REGION_BBOX } from "@/lib/map-area";
import {
  computeStormCells,
  compassLabel,
  cellLabel,
  combineBearings,
  isNearSlovakia,
} from "@/lib/storm-cells";
import { useRadarMotion } from "@/hooks/useRadarMotion";
import { radarMotionAt } from "@/lib/radar-motion";
import LightningImageExport from "@/components/LightningImageExport";
import { useT, useLanguage, translate } from "@/i18n";

/** koľko km od hraníc SR ešte výboj zobrazíme */
const NEAR_BORDER_KM = 15;

const STORM_THRESHOLD = 5;
const WINDOW_MS = 15 * 60 * 1000;
/** Časová os: 3 hodiny po 10 minútach. */
const TL_STEP_MS = 10 * 60 * 1000;
const TL_STEPS = 18;

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonContains(coords: number[][][], lon: number, lat: number): boolean {
  if (!coords.length) return false;
  if (!ringContains(coords[0], lon, lat)) return false;
  for (let i = 1; i < coords.length; i++) {
    if (ringContains(coords[i], lon, lat)) return false; // hole
  }
  return true;
}

function featureContains(feature: Feature, lon: number, lat: number): boolean {
  const geom = feature.geometry as GeoPolygon | MultiPolygon | undefined;
  if (!geom) return false;
  if (geom.type === "Polygon") return polygonContains(geom.coordinates as number[][][], lon, lat);
  if (geom.type === "MultiPolygon") {
    return (geom.coordinates as number[][][][]).some((poly) => polygonContains(poly, lon, lat));
  }
  return false;
}

function featureCentroid(feature: Feature): [number, number] | null {
  try {
    const c = L.geoJSON(feature).getBounds().getCenter();
    return [c.lat, c.lng];
  } catch {
    return null;
  }
}

export default function LightningMap() {
  const t = useT();
  const { lang } = useLanguage();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [tick, setTick] = useState(0);
  const [heat, setHeat] = useHeatMode("lightning");

  const resolveOkres = useCallback(
    (lat: number, lon: number): string | null => {
      if (!geo) return null;
      const feature = geo.features.find((f) => featureContains(f, lon, lat));
      return (feature?.properties as { name?: string } | undefined)?.name ?? null;
    },
    [geo],
  );

  /** necháme len výboje nad SR alebo najviac 15 km od hraníc */
  const nearSlovakia = useCallback(
    (lat: number, lon: number): boolean =>
      !geo || isNearFeatures(geo.features, lat, lon, NEAR_BORDER_KM),
    [geo],
  );

  const [area, setArea] = useMapArea();
  const skStrikes = useLightning(true, true, resolveOkres, nearSlovakia);
  // okolie: samostatný odber bez zápisu do histórie SR
  const regionStrikes = useLightning(
    area === "region",
    false,
    resolveOkres,
    undefined,
    REGION_BBOX,
  );
  const strikes = area === "region" ? regionStrikes : skStrikes;
  const inView = useCallback(
    (lat: number, lon: number) => (area === "region" ? inRegion(lat, lon) : nearSlovakia(lat, lon)),
    [area, nearSlovakia],
  );

  // --- časová os -------------------------------------------------------
  const [frameIndex, setFrameIndex] = useState(TL_STEPS - 1);
  const isLive = frameIndex >= TL_STEPS - 1;
  const [anchor, setAnchor] = useState(() => Date.now());
  useEffect(() => {
    if (!isLive) return;
    const t = window.setInterval(() => setAnchor(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, [isLive]);
  const frames = useMemo(() => {
    const end = Math.floor(anchor / 60_000) * 60_000;
    return Array.from({ length: TL_STEPS }, (_, i) => end - (TL_STEPS - 1 - i) * TL_STEP_MS);
  }, [anchor]);
  const { data: history, isFetching: historyLoading } = useQuery({
    queryKey: ["lightning", "history"],
    queryFn: () => listStrikeHistory(),
    enabled: !isLive || heat,
    staleTime: 5 * 60_000,
  });
  const heatPoints = useMemo<HeatPoint[]>(
    () =>
      ((history ?? []) as { lat: number; lon: number }[]).map((h) => ({
        lat: h.lat,
        lon: h.lon,
        v: 1,
      })),
    [history],
  );
  const atTime = frames[Math.min(frameIndex, frames.length - 1)];

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("LightningMap"));
    return () => {
      cancel = true;
    };
  }, []);

  // periodic re-render so ages/fading and counts stay fresh
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 20_000);
    return () => window.clearInterval(t);
  }, []);

  const recent = useMemo(() => {
    if (!isLive) {
      const list = (history ?? []) as Strike[];
      return list.filter(
        (s) => s.time <= atTime && s.time >= atTime - WINDOW_MS && inView(s.lat, s.lon),
      );
    }
    const cutoff = Date.now() - WINDOW_MS;
    return strikes.filter((s) => s.time >= cutoff && inView(s.lat, s.lon));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strikes, tick, isLive, history, atTime, inView]);

  // strike counts per okres
  const counts = useMemo(() => {
    if (!geo)
      return {} as Record<string, { name: string; count: number; center: [number, number] | null }>;
    const map: Record<string, { name: string; count: number; center: [number, number] | null }> =
      {};
    for (const s of recent) {
      const feature = geo.features.find((f) => featureContains(f, s.lon, s.lat));
      if (!feature) continue;
      const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
      if (!name) continue;
      const key = normalize(name);
      if (!map[key]) map[key] = { name, count: 0, center: featureCentroid(feature) };
      map[key].count += 1;
    }
    return map;
  }, [recent, geo]);

  const styleFn = (feature?: Feature) => {
    void feature;
    // okresy slúžia len ako podklad – vyfarbuje sa iba plocha búrkovej bunky
    return { ...DISTRICT_BASE_STYLE };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const count = counts[normalize(name)]?.count ?? 0;
    layer.bindTooltip(
      `<div class="reports-tt">
         <div class="reports-tt-title">⚡ ${translate(lang, "map.precip.district")} ${escapeHtml(name)}</div>
         <div class="reports-tt-sub">${translate(lang, "map.lightning.strikesPer15", { count })}</div>
       </div>`,
      { sticky: true, direction: "top", opacity: 1, className: "reports-tooltip" },
    );
  };

  const stormy = Object.values(counts)
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  // búrkové bunky (zhluky výbojov) + odhad smeru pohybu
  const radarField = useRadarMotion(true);
  const cells = useMemo(() => {
    const near = area === "region" ? inRegion : isNearSlovakia;
    const base = computeStormCells(recent.filter((s) => near(s.lat, s.lon))).filter((c) =>
      near(c.center[0], c.center[1]),
    );

    return base.map((cell) => {
      const motion = radarField ? radarMotionAt(radarField, cell.center[0], cell.center[1]) : null;
      return {
        ...cell,
        bearing: combineBearings(motion?.bearing ?? null, cell.bearing),
        label: cellLabel(cell, resolveOkres),
      };
    });
  }, [recent, radarField, resolveOkres, area]);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <MapAreaToggle area={area} onChange={setArea} className="" />
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          <Zap className="h-3.5 w-3.5 text-yellow-400" />
          {t("map.lightning.strikesPer15Short", { count: recent.length })}
        </span>
        <HeatToggle
          on={heat}
          onChange={setHeat}
          labels={["Body", "Hustota 3 h"]}
          className="!mb-0 sm:ml-auto"
        />
      </div>
      <div className={`relative w-full overflow-hidden rounded-xl ${mapAspectClass(area)}`}>
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          zoomControl
          attributionControl={false}
          dragging
          scrollWheelZoom={false}
          doubleClickZoom
          touchZoom
          boxZoom={false}
          keyboard={false}
          maxZoom={12}
          zoomSnap={0.1}
        >
          <NeighborBackdrop names={area !== "region"} />
          {geo ? (
            <>
              <FitArea geo={geo} area={area} />
              <GeoJSON
                key={`lightning-${heat ? "h" : "p"}-${stormy.map((s) => `${s.name}:${s.count}`).join(",")}`}
                data={geo}
                style={heat ? (f) => ({ ...styleFn(f), fillOpacity: 0 }) : styleFn}
                onEachFeature={onEach}
              />
              {heat ? (
                <HeatLayer
                  points={heatPoints}
                  clip={geo}
                  stops={HEAT_SCALES.lightning}
                  mode="density"
                  radiusKm={14}
                />
              ) : null}
            </>
          ) : null}

          {cells.map((cell) => (
            <Fragment key={cell.id}>
              {cell.hull.length >= 3 ? (
                <MapPolygon
                  positions={cell.hull}
                  pathOptions={{
                    color: "#fbbf24",
                    weight: 2,
                    fillColor: cell.count >= STORM_THRESHOLD ? "#f59e0b" : "#eab308",
                    fillOpacity: 0.35,
                  }}
                />
              ) : (
                <Circle
                  center={cell.center}
                  radius={cell.radiusKm * 1000}
                  pathOptions={{
                    color: "#fbbf24",
                    weight: 2,
                    fillColor: "#eab308",
                    fillOpacity: 0.3,
                  }}
                />
              )}
            </Fragment>
          ))}

          {recent.map((s: Strike) => {
            const ageMin = ((isLive ? Date.now() : atTime) - s.time) / 60000;
            const opacity = Math.max(0.2, 1 - ageMin / 15);
            return (
              <CircleMarker
                key={s.id}
                center={[s.lat, s.lon]}
                radius={ageMin < 1 ? 6 : 4}
                pathOptions={{
                  color: ageMin < 1 ? "#ffffff" : "#fde047",
                  weight: 1.5,
                  fillColor: "#facc15",
                  fillOpacity: opacity,
                  opacity,
                }}
              >
                <Tooltip direction="top" offset={[0, -4]} opacity={0.9}>
                  ⚡{" "}
                  {new Date(s.time).toLocaleTimeString("sk-SK", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </Tooltip>
              </CircleMarker>
            );
          })}
          <RegionBackdrop area={area} />
          <MapFullscreen />
        </MapContainer>
      </div>

      <MapTimeline
        frames={frames}
        index={frameIndex}
        onIndex={setFrameIndex}
        loading={historyLoading}
      />

      {cells.length ? (
        <div className="mt-3 rounded-lg border border-yellow-400/40 bg-yellow-400/5 px-3 py-2 text-xs">
          <div className="mb-1.5 font-medium text-foreground/90">
            {t("map.lightning.cellsAndDirection")}
          </div>
          <ul className="space-y-1">
            {cells.map((cell, i) => (
              <li key={cell.id} className="text-muted-foreground">
                <span className="font-medium text-yellow-200">
                  {cell.label ?? t("map.lightning.cellN", { n: i + 1 })}
                </span>{" "}
                · {t("map.lightning.strikesCount", { count: cell.count })} ·{" "}
                {cell.bearing != null ? (
                  <>
                    {t("map.precip.movingTo")}{" "}
                    <span className="text-foreground">{compassLabel(cell.bearing)}</span>
                  </>
                ) : (
                  t("map.precip.directionUnknown")
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <MapActionBar>
        <LightningImageExport
          cells={cells}
          strikes={recent.map((s) => ({ lat: s.lat, lon: s.lon, time: s.time }))}
          windowMinutes={15}
          area={area}
        />
      </MapActionBar>

      <div className="mt-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs">
        {stormy.length ? (
          <>
            <div className="mb-1.5 font-medium text-foreground/90">
              {t("map.lightning.activityByDistrict")}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stormy.map((s) => (
                <span
                  key={s.name}
                  className={`rounded-full border px-2 py-0.5 ${
                    s.count >= STORM_THRESHOLD
                      ? "border-yellow-400/60 bg-yellow-400/15 text-yellow-200"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {s.name} · {s.count}
                </span>
              ))}
            </div>
          </>
        ) : (
          <span className="text-muted-foreground">{t("map.lightning.noneCurrently")}</span>
        )}
      </div>
    </>
  );
}
