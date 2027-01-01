import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import HeatLayer, { HEAT_SCALES, type HeatPoint } from "@/components/HeatLayer";
import { colorAt } from "@/lib/heat";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { OkresUserStats } from "@/lib/user-geo-stats";

export type UserGeoMetric = "users" | "score";
export type UserGeoView = "okresy" | "heat";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.12));
  }, [data, map]);
  return null;
}

/** Pri oddialenej mape (telefón) sa čísla prekrývajú – vtedy ukážeme len najsilnejšie okresy. */
const ALL_LABELS_ZOOM = 7.25;
const TOP_LABELS = 12;

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  useEffect(() => onZoom(map.getZoom()), [map, onZoom]);
  return null;
}

const fmtScore = (n: number) => n.toLocaleString("sk-SK", { maximumFractionDigits: 1 });

/** Mapa registrovaných používateľov: okresy vyfarbené podľa počtu / aktivity, alebo heat mapa. */
export default function UserGeoMap({
  geo,
  okresy,
  metric,
  view,
}: {
  geo: FeatureCollection;
  okresy: OkresUserStats[];
  metric: UserGeoMetric;
  view: UserGeoView;
}) {
  const byName = useMemo(() => new Map(okresy.map((o) => [o.okres, o])), [okresy]);
  const max = Math.max(1, ...okresy.map((o) => o[metric]));
  const shown = useMemo(() => okresy.filter((o) => o[metric] > 0), [okresy, metric]);

  const [zoom, setZoom] = useState(0);
  const labelled = useMemo(() => {
    const sorted = [...shown].sort((a, b) => b[metric] - a[metric]);
    return new Set(
      (zoom >= ALL_LABELS_ZOOM ? sorted : sorted.slice(0, TOP_LABELS)).map((o) => o.okres),
    );
  }, [shown, metric, zoom]);

  const heat: HeatPoint[] = useMemo(
    () => shown.map((o) => ({ lat: o.lat, lon: o.lon, v: 0.3 + 1.3 * Math.sqrt(o[metric] / max) })),
    [shown, metric, max],
  );

  const style = (f?: Feature) => {
    const o = byName.get(String(f?.properties?.["name"] ?? ""));
    const v = o?.[metric] ?? 0;
    if (view === "heat" || v <= 0) return { ...DISTRICT_BASE_STYLE };
    const [r, g, b] = colorAt(HEAT_SCALES.reports, 0.05 + 0.95 * Math.sqrt(v / max));
    return { ...DISTRICT_BASE_STYLE, fillColor: `rgb(${r},${g},${b})`, fillOpacity: 0.8 };
  };

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl sm:aspect-[2/1]">
      <MapContainer
        center={[48.7, 19.5]}
        zoom={7}
        scrollWheelZoom={false}
        zoomSnap={0.25}
        style={{ height: "100%", width: "100%", background: "transparent" }}
      >
        <NeighborBackdrop />
        <FitToBounds data={geo} />
        <ZoomWatcher onZoom={setZoom} />
        {view === "heat" && heat.length > 0 && (
          <HeatLayer
            points={heat}
            clip={geo}
            stops={HEAT_SCALES.reports}
            mode="density"
            radiusKm={30}
            opacity={0.85}
          />
        )}
        <GeoJSON
          key={`${view}:${metric}:${max}`}
          data={geo}
          style={style}
          onEachFeature={(f, layer) => {
            const name = String(f.properties?.["name"] ?? "");
            const o = byName.get(name);
            const box = document.createElement("div");
            const title = document.createElement("strong");
            title.textContent = name;
            box.append(title);
            for (const line of [
              `Registrovaní: ${o?.users ?? 0}`,
              `Aktívni za 30 dní: ${o?.active30 ?? 0}`,
              `So zapnutými upozorneniami: ${o?.push ?? 0}`,
              `Hlásenia za 30 dní: ${o?.reports30 ?? 0}`,
              `Skóre aktivity: ${fmtScore(o?.score ?? 0)}`,
            ]) {
              box.append(document.createElement("br"), line);
            }
            layer.bindPopup(box);
          }}
        />
        {shown.map((o) => (
          <CircleMarker
            key={`${o.okres}:${view === "okresy" && labelled.has(o.okres)}`}
            center={[o.lat, o.lon]}
            radius={0}
            interactive={false}
            pathOptions={{ opacity: 0, fillOpacity: 0, weight: 0 }}
          >
            {view === "okresy" && labelled.has(o.okres) && (
              <Tooltip direction="center" offset={[0, 0]} permanent className="sws-temp-label">
                <span style={{ color: "var(--foreground)", fontWeight: 800 }}>
                  {metric === "users" ? o.users : fmtScore(o.score)}
                </span>
              </Tooltip>
            )}
          </CircleMarker>
        ))}
        <MapFullscreen />
      </MapContainer>
    </div>
  );
}
