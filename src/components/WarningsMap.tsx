import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { LEVEL_COLORS, type WarningLevel } from "@/lib/district-warnings";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(L.geoJSON(data).getBounds(), { padding: [6, 6] });
  }, [data, map]);
  return null;
}

const nameOf = (f?: Feature) => String((f?.properties as { name?: string } | null)?.name ?? "");

/**
 * Mapa slovenských okresov zafarbená podľa stupňa upozornenia.
 * S `onToggle` slúži v administrácii: klik na okres ho označí / odznačí.
 */
export default function WarningsMap({
  districts,
  onToggle,
  className = "aspect-[2/1]",
}: {
  districts: Record<string, WarningLevel>;
  onToggle?: (okres: string) => void;
  className?: string;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setGeo(d))
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  // GeoJSON v react-leaflet nepreštýluje existujúce vrstvy, preto kľúč podľa obsahu.
  const styleKey = useMemo(() => JSON.stringify(districts), [districts]);

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-border bg-map-surface ${className}`}>
      {geo ? (
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          zoomSnap={0.25}
          zoomControl={false}
          scrollWheelZoom={false}
          dragging={!onToggle}
          doubleClickZoom={false}
          attributionControl={false}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
        >
          <FitToBounds data={geo} />
          <GeoJSON
            key={styleKey}
            data={geo}
            style={(f) => {
              const lvl = districts[nameOf(f)];
              return lvl
                ? { ...DISTRICT_BASE_STYLE, fillColor: LEVEL_COLORS[lvl], fillOpacity: 0.75, color: "#ffffff", weight: 1 }
                : DISTRICT_BASE_STYLE;
            }}
            onEachFeature={(f, layer) => {
              const name = nameOf(f);
              const lvl = districts[name];
              layer.bindTooltip(lvl ? `${name} · stupeň ${lvl}` : name, { sticky: true });
              if (onToggle) layer.on("click", () => onToggle(name));
            }}
          />
        </MapContainer>
      ) : null}
    </div>
  );
}
