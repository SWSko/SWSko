import { useEffect, useState } from "react";
import { GeoJSON, Marker, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";

/** Názvy štátov (slovensky) a bod, kde sa vypíšu. small = ukáž až pri väčšom priblížení. */
const COUNTRY_LABELS: Array<[string, number, number, boolean?]> = [
  ["Slovensko", 48.75, 19.6],
  ["Česko", 49.8, 15.4],
  ["Poľsko", 52.1, 19.4],
  ["Maďarsko", 47.1, 19.4],
  ["Rakúsko", 47.45, 14.3],
  ["Nemecko", 51.2, 10.3],
  ["Ukrajina", 49.2, 31.0],
  ["Rumunsko", 45.9, 24.9],
  ["Srbsko", 44.0, 20.9],
  ["Chorvátsko", 45.6, 16.2, true],
  ["Slovinsko", 46.1, 14.8, true],
  ["Bosna a Hercegovina", 44.2, 17.8, true],
  ["Čierna Hora", 42.75, 19.25, true],
  ["Albánsko", 41.1, 20.0, true],
  ["Severné Macedónsko", 41.6, 21.7, true],
  ["Moldavsko", 47.2, 28.5, true],
  ["Bulharsko", 42.7, 25.3],
  ["Grécko", 39.6, 22.0],
  ["Turecko", 39.0, 33.0],
  ["Taliansko", 42.9, 12.6],
  ["Švajčiarsko", 46.8, 8.2, true],
  ["Francúzsko", 46.6, 2.4],
  ["Belgicko", 50.6, 4.6, true],
  ["Holandsko", 52.3, 5.6, true],
  ["Dánsko", 56.0, 9.2],
  ["Spojené kráľovstvo", 52.6, -1.6],
  ["Írsko", 53.2, -8.0],
  ["Španielsko", 40.2, -3.6],
  ["Portugalsko", 39.7, -8.0, true],
  ["Bielorusko", 53.6, 28.0],
  ["Litva", 55.3, 23.9],
  ["Lotyšsko", 56.9, 24.8],
  ["Estónsko", 58.7, 25.5],
  ["Švédsko", 59.6, 15.0],
  ["Nórsko", 60.3, 8.6],
  ["Rusko", 55.5, 38.0],
  ["Maroko", 33.6, -6.0],
  ["Alžírsko", 34.3, 3.0],
  ["Tunisko", 34.2, 9.5, true],
];

/** Malé štáty ukážeme až od tohto priblíženia, aby sa názvy neprekrývali. */
const SMALL_MIN_ZOOM = 6;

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
