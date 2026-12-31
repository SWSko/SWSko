import { GeoJSON, Pane } from "react-leaflet";
import type { FeatureCollection } from "geojson";

/** Hranice okresov nad radarom: svetlá čiara s tmavým lemom je čitateľná na každej farbe stupnice. */
export default function RadarOutline({ geo }: { geo: FeatureCollection }) {
  return (
    <Pane name="radar-outline" style={{ zIndex: 450, pointerEvents: "none" }}>
      <GeoJSON
        data={geo}
        interactive={false}
        style={() => ({ color: "#0b1220", opacity: 0.45, weight: 1.8, fill: false })}
      />
      <GeoJSON
        data={geo}
        interactive={false}
        style={() => ({ color: "#ffffff", opacity: 0.75, weight: 0.7, fill: false })}
      />
    </Pane>
  );
}
