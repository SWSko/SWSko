import { MapActionBar } from "@/components/MapActions";
import { logError } from "@/lib/log-error";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapContainer, GeoJSON, Marker, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2 } from "lucide-react";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { FitArea, MapAreaToggle, RegionBackdrop } from "@/components/MapArea";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import {
  mapAspectClass,
  REGION_HEAT_FRAME,
  REGION_HEAT_MAX_KM,
  useRegionHeatClip,
  type MapArea,
} from "@/lib/map-area";
import { useIsMobile } from "@/hooks/use-mobile";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useHeatMode, useMapValues, type HeatKind, type HeatStops } from "@/lib/heat";

/** Jedna stanica na mape s hodnotou (smer vetra, tlak, zmena za hodinu…). */
export type StationMapPoint = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** HTML štítka priamo na mape */
  html: string;
  color: string;
  /** hodnota v detaile stanice, napr. „+1,2 °C“ */
  value: string;
  /** doplnkový riadok v detaile (čas, smer…) */
  sub?: string;
  /** väčšie číslo = stanica sa zobrazí aj pri oddialenej mape */
  priority?: number;
};

export type LegendItem = { color: string; label: string };

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

/**
 * Preriedi stanice, aby bolo rovnomerne pokryté celé územie (farthest-point
 * sampling). Niekoľko staníc s najvyššou prioritou je vždy zobrazených.
 */
function thinPoints(list: StationMapPoint[], limit: number): StationMapPoint[] {
  if (list.length <= limit) return list;
  const dist2 = (a: StationMapPoint, b: StationMapPoint) => {
    const dx = (a.lon - b.lon) * 0.67;
    const dy = a.lat - b.lat;
    return dx * dx + dy * dy;
  };
  const byPriority = [...list].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const mustCount = byPriority[0]?.priority ? 5 : 0;
  const picked = byPriority.slice(0, mustCount);
  const rest = byPriority.slice(mustCount).sort((a, b) => a.lon - b.lon);
  if (!picked.length) picked.push(rest.shift()!);
  while (picked.length < limit && rest.length) {
    let bestIdx = 0;
    let bestDist = -1;
    rest.forEach((cand, i) => {
      let nearest = Infinity;
      for (const p of picked) nearest = Math.min(nearest, dist2(cand, p));
      if (nearest > bestDist) {
        bestDist = nearest;
        bestIdx = i;
      }
    });
    picked.push(rest.splice(bestIdx, 1)[0]!);
  }
  return picked;
}

function Legend({ items, title }: { items: LegendItem[]; title?: string }) {
  return (
    <>
      {title ? <span className="font-semibold">{title}</span> : null}
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </>
  );
}

/** Mapa Slovenska so štítkami hodnôt pri staniciach SHMÚ (spoločný základ máp staníc). */
export default function StationValueMap({
  points,
  loading = false,
  empty,
  legend,
  legendTitle,
  iconSize = [56, 24],
  footer,
  exportButton,
  heat,
  area = "sk",
  onAreaChange,
}: {
  points: StationMapPoint[];
  loading?: boolean;
  /** text, keď nie sú žiadne údaje */
  empty?: string;
  legend?: LegendItem[];
  legendTitle?: string;
  /** veľkosť štítka [šírka, výška] na počítači */
  iconSize?: [number, number];
  footer?: ReactNode;
  /** tlačidlo na stiahnutie obrázka pod mapou */
  exportButton?: ReactNode;
  /** farebná plocha (heat mapa) s prepínačom Body / Plocha */
  heat?: { kind: HeatKind; points: HeatPoint[]; stops?: HeatStops };
  /** výrez mapy; „region“ = Slovensko a okolie */
  area?: MapArea;
  /** zobrazí prepínač výrezu Slovensko / Slovensko a okolie */
  onAreaChange?: (a: MapArea) => void;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const isMobile = useIsMobile();
  const [heatOn, setHeatOn] = useHeatMode(heat?.kind ?? "pressure");
  const [showValues] = useMapValues();
  const heatActive = !!heat && heatOn;
  // vo výreze okolia plocha cez celé územie SR, CZ, AT, PL a HU
  const regionClip = useRegionHeatClip(heatActive && area === "region");
  const heatClip = area === "region" ? regionClip : geo;

  useEffect(() => {
    let alive = true;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(logError("StationValueMap"));
    return () => {
      alive = false;
    };
  }, []);

  const shown = useMemo(() => {
    const z = Math.floor(zoom);
    const limit = z <= 7 ? 25 : z === 8 ? 45 : z === 9 ? 80 : z === 10 ? 140 : Infinity;
    if (!Number.isFinite(limit)) return points;
    const scale = area === "region" ? 2 : 1;
    return thinPoints(points, Math.round(limit * scale * (isMobile ? 0.6 : 1)));
  }, [points, zoom, isMobile, area]);

  const [w, h] = isMobile
    ? [Math.round(iconSize[0] * 0.85), Math.round(iconSize[1] * 0.85)]
    : iconSize;

  return (
    <div className="space-y-2">
      {onAreaChange || heat ? (
        <div className="flex flex-wrap items-center gap-2">
          {onAreaChange ? <MapAreaToggle area={area} onChange={onAreaChange} className="" /> : null}
          {heat ? (
            <HeatToggle on={heatOn} onChange={setHeatOn} withValues className="!mb-0 sm:ml-auto" />
          ) : null}
        </div>
      ) : null}
      <div className={`relative w-full overflow-hidden rounded-xl ${mapAspectClass(area)}`}>
        {geo ? (
          <>
            <MapContainer
              zoomSnap={0.25}
              center={[48.7, 19.5]}
              zoom={7}
              zoomControl
              attributionControl={false}
              dragging
              scrollWheelZoom
              doubleClickZoom
              touchZoom
              maxZoom={12}
              style={{ height: "100%", width: "100%", background: "transparent" }}
            >
              <NeighborBackdrop names={area !== "region"} />
              <FitArea geo={geo} area={area} />
              <ZoomListener onZoom={setZoom} />
              {heatActive && heatClip && heat.points.length ? (
                <HeatLayer
                  points={heat.points}
                  clip={heatClip}
                  frame={area === "region" ? REGION_HEAT_FRAME : undefined}
                  maxKm={area === "region" ? REGION_HEAT_MAX_KM : undefined}
                  stops={heat.stops ?? HEAT_SCALES[heat.kind]}
                />
              ) : null}
              <GeoJSON
                key={heatActive ? "heat" : "plain"}
                data={geo}
                style={() => ({
                  ...DISTRICT_BASE_STYLE,
                  ...(heatActive ? { fillOpacity: 0 } : {}),
                })}
              />
              {(heatActive && !showValues ? [] : shown).map((p) => (
                <Marker
                  key={p.id}
                  position={[p.lat, p.lon]}
                  icon={L.divIcon({
                    className: "sws-temp-label",
                    html: p.html,
                    iconSize: [w, h],
                    iconAnchor: [w / 2, h / 2],
                  })}
                >
                  <MapInfo>
                    <div className="text-center">
                      <strong className="block text-sm">{p.name}</strong>
                      <span className="text-lg font-extrabold" style={{ color: p.color }}>
                        {p.value}
                      </span>
                      {p.sub ? <span className="mt-0.5 block text-xs">{p.sub}</span> : null}
                    </div>
                  </MapInfo>
                </Marker>
              ))}
              <RegionBackdrop area={area} labels={false} heat={heatActive} />
              <MapFullscreen />
            </MapContainer>
            {legend?.length ? (
              <div className="pointer-events-none absolute bottom-3 right-3 z-[500] hidden flex-col gap-1 rounded-lg border border-border/70 bg-background/85 px-2.5 py-1.5 text-[11px] text-foreground shadow-lg backdrop-blur sm:flex">
                <Legend items={legend} title={legendTitle} />
              </div>
            ) : null}
            {!loading && !points.length && empty ? (
              <div className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center">
                <span className="rounded-lg border border-border/70 bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow">
                  {empty}
                </span>
              </div>
            ) : null}
          </>
        ) : null}
        {!geo || loading ? (
          <div className="absolute inset-0 z-[600] flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none" />
          </div>
        ) : null}
      </div>
      {/* mobil: legenda pod mapou, aby neprekrývala stanice */}
      {legend?.length ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground sm:hidden">
          <Legend items={legend} title={legendTitle} />
        </div>
      ) : null}
      <MapActionBar>{exportButton}</MapActionBar>
      {footer}
    </div>
  );
}
