import { useEffect, useState } from "react";
import { GeoJSON, Marker, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { COUNTRY_LABELS, SMALL_MIN_ZOOM } from "@/lib/satellite-countries";

const iconCache = new Map<string, L.DivIcon>();
function labelIcon(name: string): L.DivIcon {
  let icon = iconCache.get(name);
  if (!icon) {
    icon = L.divIcon({
      className: "sat-country-label",
      html: `<span>${name}</span>`,
      iconSize: [0, 0],
    });
    iconCache.set(name, icon);
  }
  return icon;
}

/**
 * Nenápadný podklad pre družicové snímky: len hranice štátov a slabé názvy štátov,
 * bez miest – dôležitá je oblačnosť.
 */
export default function SatelliteBasemap() {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  const [borders, setBorders] = useState<FeatureCollection | null>(null);
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  useEffect(() => {
    let cancel = false;
    fetch("/data/europe-borders.geojson")
      .then((r) => (r.ok ? r.json() : null))
      .then((g: FeatureCollection | null) => {
        if (!cancel && g) setBorders(g);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <>
      <Pane name="sat-borders" style={{ zIndex: 630, pointerEvents: "none" }}>
        {borders && (
          <GeoJSON
            data={borders}
            interactive={false}
            style={() => ({ color: "#ffffff", weight: 1, opacity: 0.55, fill: false })}
          />
        )}
      </Pane>
      <Pane name="sat-labels" style={{ zIndex: 640, pointerEvents: "none" }}>
        {COUNTRY_LABELS.filter(([, , , small]) => !small || zoom >= SMALL_MIN_ZOOM).map(([name, lat, lon]) => (
          <Marker key={name} position={[lat, lon]} icon={labelIcon(name)} interactive={false} keyboard={false} />
        ))}
      </Pane>
    </>
  );
}
