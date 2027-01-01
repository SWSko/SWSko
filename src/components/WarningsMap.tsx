import { logError } from "@/lib/log-error";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import {
  type StormLevel,
  STORM_INTENSITY,
  type WarningJav,
  type WarningLevel,
} from "@/lib/district-warnings";
import { refitOnRotate } from "@/lib/map-rotate";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const fit = () =>
      map.fitBounds(L.geoJSON(data).getBounds(), { padding: [6, 6], animate: false });
    fit();
    return refitOnRotate(map, fit);
  }, [data, map]);
  return null;
}

const nameOf = (f?: Feature) => String((f?.properties as { name?: string } | null)?.name ?? "");

/**
 * Mapa slovenských okresov zafarbená podľa stupňa upozornenia.
 * S `onToggle` slúži v administrácii: klik na okres ho označí / odznačí.
 */
export default function WarningsMap({
  jav,
  districts,
  intensity,
  notes,
  colors,
  labels,
  onToggle,
  className = "aspect-[2/1]",
}: {
  jav: WarningJav;
  districts: Record<string, WarningLevel>;
  /** Len búrky: intenzita určuje farbu a hrúbku okraja okresu. */
  intensity?: Record<string, StormLevel>;
  /** Poznámka k okresu do bubliny, napr. „na horách". */
  notes?: Record<string, string>;
  /** Farby stupňov (index 0 = stupeň 1). */
  colors: string[];
  /** Popisy stupňov pre bublinu pri okrese. */
  labels: string[];
  onToggle?: (okres: string) => void;
  className?: string;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setGeo(d))
      .catch(logError("WarningsMap"));
    return () => {
      cancel = true;
    };
  }, []);

  // GeoJSON v react-leaflet nepreštýluje existujúce vrstvy, preto kľúč podľa obsahu.
  const styleKey = useMemo(
    () => JSON.stringify([jav, districts, intensity ?? null, notes ?? null, colors, labels]),
    [jav, districts, intensity, notes, colors, labels],
  );

  return (
    <div className={`relative w-full overflow-hidden rounded-xl ${className}`}>
      {geo ? (
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          zoomSnap={0.25}
          zoomControl={!onToggle}
          scrollWheelZoom={false}
          dragging={!onToggle}
          touchZoom={!onToggle}
          doubleClickZoom={false}
          maxZoom={12}
          attributionControl={false}
          style={{ height: "100%", width: "100%", background: "transparent" }}
        >
          <NeighborBackdrop />
          <FitToBounds data={geo} />
          <GeoJSON
            key={styleKey}
            data={geo}
            style={(f) => {
              const name = nameOf(f);
              const lvl = districts[name];
              if (!lvl) return DISTRICT_BASE_STYLE;
              const outline = intensity?.[name] ? STORM_INTENSITY[intensity[name]!].outline : null;
              return {
                ...DISTRICT_BASE_STYLE,
                fillColor: colors[lvl - 1] ?? "#94A3B8",
                fillOpacity: 0.8,
                color: outline ?? "#0b1220",
                weight: outline ? 3 : 1,
              };
            }}
            onEachFeature={(f, layer) => {
              const name = nameOf(f);
              const lvl = districts[name];
              const int = intensity?.[name];
              const tip = !lvl
                ? name
                : jav === "burky"
                  ? `${name} · pravdepodobnosť ${(labels[lvl - 1] ?? "").toLowerCase()}${int ? ` · ${STORM_INTENSITY[int].label.toLowerCase()}` : ""}`
                  : `${name} · ${labels[lvl - 1] ?? `stupeň ${lvl}`}${notes?.[name] ? ` · ${notes[name]}` : ""}`;
              layer.bindTooltip(tip, { sticky: true });
              if (onToggle) layer.on("click", () => onToggle(name));
              // Okresy so zvýrazneným okrajom navrch, aby ich okraj neprekryli susedia.
              if (int && int > 1) layer.on("add", () => (layer as L.Path).bringToFront());
            }}
          />
          {!onToggle ? <MapFullscreen /> : null}
        </MapContainer>
      ) : null}
    </div>
  );
}
