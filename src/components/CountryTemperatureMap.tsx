import { logError } from "@/lib/log-error";
import { useIsMobile } from "@/hooks/use-mobile";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop, { type HomeCountry } from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode, useMapValues } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, type HeatPoint } from "@/components/HeatLayer";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, useMap, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { FeatureCollection } from "geojson";
import type { StationReading } from "@/lib/station-types";
import { Loader2 } from "lucide-react";
import { useT } from "@/i18n";
import { fmt1, fmtC } from "@/lib/format-num";
import { refitOnRotate } from "@/lib/map-rotate";

/** Farba podľa teploty — rovnaká škála ako na slovenskej mape. */
function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => map.fitBounds(bounds, { padding: [8, 8], animate: false });
    fit();
    map.setMaxBounds(bounds.pad(0.12));
    return refitOnRotate(map, fit);
  }, [data, map]);
  return null;
}

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

/** Rovnomerné preriedenie staníc (farthest-point sampling). */
function thinStations(list: StationReading[], limit: number): StationReading[] {
  if (list.length <= limit) return list;
  const dist2 = (a: StationReading, b: StationReading) => {
    const dx = ((a.lon as number) - (b.lon as number)) * 0.67;
    const dy = (a.lat as number) - (b.lat as number);
    return dx * dx + dy * dy;
  };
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

type Props = {
  readings: StationReading[];
  geoUrl: string;
  center: [number, number];
  /** kliknutie na "Detail stanice" v bubline */
  onSelect?: (reading: StationReading) => void;
  className?: string;
};

/** Mapa aktuálnych teplôt pre zvolenú krajinu (CZ/AT). */
export default function CountryTemperatureMap({
  readings,
  geoUrl,
  center,
  onSelect,
  className,
}: Props) {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const [heat] = useHeatMode("temp");
  const [showValues] = useMapValues();
  const isMobile = useIsMobile();
  const heatPoints = useMemo<HeatPoint[]>(
    () =>
      readings
        .filter((r) => typeof r.lat === "number" && typeof r.lon === "number")
        .map((r) => ({ lat: r.lat as number, lon: r.lon as number, v: r.temp })),
    [readings],
  );

  useEffect(() => {
    let alive = true;
    setGeo(null);
    fetch(geoUrl)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(logError("CountryTemperatureMap"));
    return () => {
      alive = false;
    };
  }, [geoUrl]);

  const withCoords = useMemo(() => {
    const coords = readings.filter((r) => typeof r.lat === "number" && typeof r.lon === "number");
    const z = Math.floor(zoom);
    const limit = z <= 7 ? 25 : z === 8 ? 45 : z === 9 ? 80 : z === 10 ? 140 : Infinity;
    if (!Number.isFinite(limit)) return coords;
    return thinStations(coords, isMobile ? Math.round((limit as number) * 0.6) : (limit as number));
  }, [readings, zoom, isMobile]);

  return (
    <div className={`relative h-full w-full overflow-hidden rounded-xl ${className ?? ""}`}>
      {geo ? (
        <MapContainer
          zoomSnap={0.25}
          center={center}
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
          <NeighborBackdrop
            home={geoUrl.match(/\/(cz|at|pl|hu)-/)?.[1] as HomeCountry | undefined}
          />
          <FitToBounds data={geo} />
          <ZoomListener onZoom={setZoom} />
          {heat ? <HeatLayer points={heatPoints} clip={geo} stops={HEAT_SCALES.temp} /> : null}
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
            withCoords.map((r, i) => (
              <Marker
                key={`${r.id}-${i}`}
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
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(r)}
                        className="mt-1 block w-full text-xs font-semibold text-primary hover:underline"
                      >
                        {t("map.stationDetail")}
                      </button>
                    ) : null}
                  </div>
                </MapInfo>
              </Marker>
            ))}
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
