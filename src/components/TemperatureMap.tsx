import { logError } from "@/lib/log-error";
import { useIsMobile } from "@/hooks/use-mobile";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode, useMapValues } from "@/lib/heat";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, Marker, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import TempTrend from "@/components/TempTrend";
import HeatLayer, { HEAT_SCALES, type HeatPoint } from "@/components/HeatLayer";
import { useStationTrends } from "@/hooks/useStationTrends";
import type { FeatureCollection } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import type { StationReading } from "@/lib/station-types";
import { Loader2 } from "lucide-react";
import { fmt1, fmtC } from "@/lib/format-num";
import { FitArea, RegionBackdrop } from "@/components/MapArea";
import {
  REGION_HEAT_FRAME,
  REGION_HEAT_MAX_KM,
  useRegionHeatClip,
  type MapArea,
} from "@/lib/map-area";
import { useNeighborStations } from "@/hooks/useNeighborStations";

/** Farba podľa teploty — zhodná so škálou v denných extrémoch a exportoch. */
function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

/**
 * Preriedi stanice tak, aby bolo rovnomerne pokryté celé územie (farthest-point
 * sampling) — na prehľadnej mape zobrazíme len obmedzený počet staníc.
 */
function thinStations(list: StationReading[], limit: number): StationReading[] {
  if (list.length <= limit) return list;
  const dist2 = (a: StationReading, b: StationReading) => {
    const dx = ((a.lon as number) - (b.lon as number)) * 0.67;
    const dy = (a.lat as number) - (b.lat as number);
    return dx * dx + dy * dy;
  };
  // začneme najzápadnejšou stanicou, aby bol výber deterministický
  const rest = [...list].sort((a, b) => (a.lon as number) - (b.lon as number));
  const picked: StationReading[] = [rest.shift()!];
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

type TemperatureMapProps = {
  readings: StationReading[];
  className?: string;
  /** výrez mapy; „region“ pridá stanice susedných krajín */
  area?: MapArea;
};

/** Interaktívna mapa Slovenska s aktuálnymi teplotami zo staníc. */
export default function TemperatureMap({ readings, className, area = "sk" }: TemperatureMapProps) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const [heat] = useHeatMode("temp");
  // vo výreze okolia plocha cez celé územie SR, CZ, AT, PL a HU
  const regionClip = useRegionHeatClip(heat && area === "region");
  const heatClip = area === "region" ? regionClip : geo;
  const [showValues] = useMapValues();
  const isMobile = useIsMobile();
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadGeo()
      .then((d) => {
        if (alive) setGeo(d);
      })
      .catch(logError("TemperatureMap"));
    return () => {
      alive = false;
    };
  }, []);

  const neighbors = useNeighborStations(area === "region");
  const withCoords = useMemo(() => {
    const coords = [...readings, ...neighbors].filter(
      (r) => typeof r.lat === "number" && typeof r.lon === "number",
    );
    // Postupné zahusťovanie — každé priblíženie pridá ďalšie stanice.
    const z = Math.floor(zoom);
    const limit = z <= 7 ? 25 : z === 8 ? 45 : z === 9 ? 80 : z === 10 ? 140 : Infinity;
    if (!Number.isFinite(limit)) return coords;
    const scale = area === "region" ? 2 : 1;
    return thinStations(coords, Math.round((limit as number) * scale * (isMobile ? 0.6 : 1)));
  }, [readings, neighbors, zoom, isMobile, area]);

  const trends = useStationTrends();

  const heatPoints = useMemo<HeatPoint[]>(
    () =>
      [...readings, ...neighbors]
        .filter((r) => typeof r.lat === "number" && typeof r.lon === "number")
        .map((r) => ({ lat: r.lat as number, lon: r.lon as number, v: r.temp })),
    [readings, neighbors],
  );

  return (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full overflow-hidden rounded-xl ${className ?? ""}`}
    >
      {geo ? (
        <MapContainer
          zoomSnap={0.25}
          center={[48.7, 19.5]}
          zoom={7}
          scrollWheelZoom
          style={{ height: "100%", width: "100%", background: "transparent" }}
          zoomControl
          attributionControl={false}
          dragging
          doubleClickZoom
          touchZoom
          maxZoom={12}
        >
          <NeighborBackdrop names={area !== "region"} />
          <FitArea geo={geo} area={area} />
          <ZoomListener onZoom={setZoom} />
          {heat && heatClip ? (
            <HeatLayer
              points={heatPoints}
              clip={heatClip}
              frame={area === "region" ? REGION_HEAT_FRAME : undefined}
              maxKm={area === "region" ? REGION_HEAT_MAX_KM : undefined}
              stops={HEAT_SCALES.temp}
            />
          ) : null}
          <GeoJSON
            key={heat ? "heat" : "plain"}
            data={geo}
            style={() => ({
              ...DISTRICT_BASE_STYLE,
              fillColor: "var(--district-fill)",
              fillOpacity: heat ? 0 : 0.75,
              color: "var(--district-stroke)",
              weight: 1,
            })}
          />
          {(!heat || showValues) &&
            withCoords.map((r) => (
              <Marker
                key={r.id}
                position={[r.lat as number, r.lon as number]}
                icon={L.divIcon({
                  className: "sws-temp-label",
                  html: `<span style="color:${tempColor(r.temp)};font-weight:800">${fmt1(r.temp)}°</span>`,
                  iconSize: [44, 20],
                  iconAnchor: [22, 10],
                })}
              >
                <MapInfo>
                  <div className="text-center">
                    <strong className="block text-sm">{r.name}</strong>
                    <span className="text-lg font-extrabold" style={{ color: tempColor(r.temp) }}>
                      {fmtC(r.temp)}
                    </span>
                    <span className="mt-0.5 block">
                      <TempTrend delta={trends[r.id]} compact />
                    </span>
                  </div>
                </MapInfo>
              </Marker>
            ))}
          <RegionBackdrop area={area} labels={false} heat={heat} />
          <MapFullscreen />
        </MapContainer>
      ) : null}
      {geo ? null : (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}
    </div>
  );
}
