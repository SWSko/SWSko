import { useEffect, useState } from "react";
import { GeoJSON, Pane, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { fitMapBounds } from "@/lib/fit-map-bounds";
import { REGION_LATLNG_BOUNDS, type MapArea } from "@/lib/map-area";

export function MapAreaToggle({ area, onChange, className = "mb-2" }: { area: MapArea; onChange: (a: MapArea) => void; className?: string }) {
  return (
    <div className={`inline-flex rounded-lg border border-border/70 bg-card/60 p-0.5 text-xs ${className}`} role="group" aria-label="Výrez mapy">
      {(
        [
          ["sk", "Slovensko"],
          ["region", "Slovensko a okolie"],
        ] as const
      ).map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={area === value}
          onClick={() => onChange(value)}
          className={`rounded-md px-3 py-1 font-medium transition-colors ${
            area === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * Prispôsobí mapu výrezu a znovu ju prispôsobí pri každej zmene veľkosti rámika
 * (otočenie mobilu, zmena okna, celá obrazovka).
 */
export function FitArea({ geo, area, bounds }: { geo?: FeatureCollection | null; area: MapArea; bounds?: L.LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    const target =
      area === "region" ? REGION_LATLNG_BOUNDS : bounds ? L.latLngBounds(bounds as L.LatLngBoundsLiteral) : geo ? L.geoJSON(geo).getBounds() : null;
    if (!target) return;
    let frame: number | undefined;
    const fit = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = undefined;
        map.setMaxBounds(undefined as unknown as L.LatLngBoundsExpression);
        fitMapBounds(map, target);
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    fit();
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [map, area, geo, bounds]);
  return null;
}

const NEIGHBORS = ["cz", "at", "pl", "hu"] as const;
let neighborCache: Promise<FeatureCollection> | null = null;
function loadNeighbors(): Promise<FeatureCollection> {
  neighborCache ??= Promise.all(
    NEIGHBORS.map((c) =>
      fetch(`/data/${c}-outline.geojson`)
        .then((r) => r.json() as Promise<FeatureCollection>)
        .catch(() => ({ type: "FeatureCollection", features: [] }) as FeatureCollection),
    ),
  ).then((list) => ({ type: "FeatureCollection", features: list.flatMap((f) => f.features) }));
  return neighborCache;
}

/** Podklad pre výrez „Slovensko a okolie“: susedné krajiny a názvy miest. */
export function RegionBackdrop({ area, labels = true }: { area: MapArea; labels?: boolean }) {
  const [neighbors, setNeighbors] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    if (area !== "region" || neighbors) return;
    let alive = true;
    loadNeighbors().then((d) => {
      if (alive) setNeighbors(d);
    });
    return () => {
      alive = false;
    };
  }, [area, neighbors]);
  if (area !== "region") return null;
  return (
    <>
      {neighbors ? (
        <Pane name="region-neighbors" style={{ zIndex: 350 }}>
          <GeoJSON
            data={neighbors}
            interactive={false}
            style={() => ({ color: "var(--district-stroke)", weight: 1, opacity: 0.6, fillColor: "var(--district-fill)", fillOpacity: 0.35 })}
          />
        </Pane>
      ) : null}
      {labels ? (
        <Pane name="region-labels" style={{ zIndex: 640, pointerEvents: "none" }}>
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri, HERE, Garmin"
            maxZoom={10}
          />
        </Pane>
      ) : null}
    </>
  );
}
