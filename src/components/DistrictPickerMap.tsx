import { useEffect, useState } from "react";
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, { padding: [10, 10], animate: false });
    };
    fit();
    const t = window.setTimeout(fit, 200);
    const ro = new ResizeObserver(() => fit());
    ro.observe(map.getContainer());
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
  }, [data, map]);
  return null;
}

/** Klikacia mapa okresov – slúži len na výber okresu. */
export default function DistrictPickerMap({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (okres: string) => void;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  if (!geo) {
    return (
      <div className="aspect-[2/1] w-full animate-pulse rounded-xl border border-border bg-card/40" />
    );
  }

  return (
    <MapContainer
      className="aspect-[2/1] w-full rounded-xl border border-border bg-card/40"
      center={[48.7, 19.5]}
      zoom={7}
      zoomControl={false}
      scrollWheelZoom={false}
      dragging={false}
      doubleClickZoom={false}
      attributionControl={false}
    >
      <FitToBounds data={geo} />
      <GeoJSON
        key={selected ?? "none"}
        data={geo}
        style={(f) =>
          f?.properties?.["name"] === selected
            ? {
                ...DISTRICT_BASE_STYLE,
                color: "var(--primary)",
                weight: 2,
                fillColor: "var(--primary)",
                fillOpacity: 0.55,
              }
            : DISTRICT_BASE_STYLE
        }
        onEachFeature={(feature, layer) => {
          const name = (feature.properties as { name?: string } | undefined)?.name;
          if (!name) return;
          layer.bindTooltip(name, { sticky: true });
          layer.on({
            click: () => onSelect(name),
            mouseover: () => (layer as L.Path).setStyle({ fillOpacity: 0.7 }),
            mouseout: () =>
              (layer as L.Path).setStyle({
                fillOpacity: name === selected ? 0.55 : DISTRICT_BASE_STYLE.fillOpacity,
              }),
          });
        }}
      />
    </MapContainer>
  );
}
