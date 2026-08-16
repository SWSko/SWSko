import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { FeatureCollection } from "geojson";
import type { StationReading } from "@/lib/station-types";
import { Loader2 } from "lucide-react";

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

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.12));
  }, [data, map]);
  return null;
}

/** Interaktívna mapa Slovenska s aktuálnymi teplotami zo staníc. */
export default function TemperatureMap({ readings }: { readings: StationReading[] }) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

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

  const withCoords = useMemo(
    () => readings.filter((r) => typeof r.lat === "number" && typeof r.lon === "number"),
    [readings],
  );

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[2/1]">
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
          <FitToBounds data={geo} />
          <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
          {withCoords.map((r) => (
            <CircleMarker
              key={r.id}
              center={[r.lat as number, r.lon as number]}
              radius={6}
              pathOptions={{
                fillColor: tempColor(r.temp),
                fillOpacity: 0.9,
                color: "rgba(255, 255, 255, 0.5)",
                weight: 1,
              }}
            >
              <Tooltip direction="center" offset={[0, 0]} permanent className="sws-temp-label">
                <span style={{ color: tempColor(r.temp), fontWeight: 800 }}>{r.temp.toFixed(1)}°</span>
              </Tooltip>
              <Popup>
                <strong>{r.name}</strong>
                <br />
                {r.temp.toFixed(1)} °C
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      ) : (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}
    </div>
  );
}
