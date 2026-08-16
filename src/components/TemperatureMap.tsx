import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  GeoJSON,
  CircleMarker,
  Popup,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { FeatureCollection } from "geojson";
import type { StationReading } from "@/lib/station-types";
import { Loader2 } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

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

function FitToBounds({
  data,
  padding,
}: {
  data: FeatureCollection;
  padding: [number, number];
}) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding, animate: false });
      map.setMaxBounds(bounds.pad(0.12));
    }
  }, [data, map, padding]);
  return null;
}

function ZoomHandler({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMap();
  useEffect(() => {
    const update = () => onZoom(map.getZoom());
    update();
    map.on("zoomend", update);
    map.on("moveend", update);
    return () => {
      map.off("zoomend", update);
      map.off("moveend", update);
    };
  }, [map, onZoom]);
  return null;
}

/** Interaktívna mapa Slovenska s aktuálnymi teplotami zo staníc. */
export default function TemperatureMap({
  readings,
}: {
  readings: StationReading[];
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const [padding, setPadding] = useState<[number, number]>([20, 20]);
  const isMobile = useIsMobile();

  useEffect(() => {
    let alive = true;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const update = () =>
      setPadding(window.innerWidth < 768 ? [36, 36] : [20, 20]);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const withCoords = useMemo(
    () => readings.filter((r) => typeof r.lat === "number" && typeof r.lon === "number"),
    [readings],
  );

  // Na mobile sa štítky zobrazia až pri väčšom priblížení, aby sa nepřekrývaly.
  const labelZoom = isMobile ? 9 : 8;
  const showLabels = zoom >= labelZoom;

  // Dynamická veľkosť bodiek podľa priblíženia a zariadenia.
  const markerRadius = isMobile ? 4 + zoom * 0.25 : 3 + zoom * 0.2;

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[3/2] sm:aspect-[2/1]">
      {geo ? (
        <MapContainer
          center={[48.7, 19.5]}
          zoom={7}
          scrollWheelZoom
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl
          attributionControl={false}
          dragging
          doubleClickZoom
          touchZoom
          maxZoom={12}
        >
          <FitToBounds data={geo} padding={padding} />
          <ZoomHandler onZoom={setZoom} />
          <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
          {withCoords.map((r) => (
            <CircleMarker
              key={r.id}
              center={[r.lat as number, r.lon as number]}
              radius={markerRadius}
              pathOptions={{
                fillColor: tempColor(r.temp),
                fillOpacity: 0.9,
                color: "rgba(255, 255, 255, 0.5)",
                weight: 1,
              }}
            >
              <Tooltip
                direction="center"
                offset={[0, 0]}
                permanent={showLabels}
                className="sws-temp-label"
              >
                <span style={{ color: tempColor(r.temp), fontWeight: 800 }}>
                  {r.temp.toFixed(1)}°
                </span>
              </Tooltip>
              <Popup className="sws-temp-popup">
                <div className="text-center">
                  <strong className="block text-sm">{r.name}</strong>
                  <span
                    className="text-lg font-extrabold"
                    style={{ color: tempColor(r.temp) }}
                  >
                    {r.temp.toFixed(1)}°C
                  </span>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {!showLabels && (
            <div className="pointer-events-none absolute bottom-2 right-2 z-[500] rounded-lg border border-border/50 bg-card/80 px-2.5 py-1.5 text-[10px] text-muted-foreground backdrop-blur">
              Priblíž pre teploty
            </div>
          )}
        </MapContainer>
      ) : (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}
    </div>
  );
}
