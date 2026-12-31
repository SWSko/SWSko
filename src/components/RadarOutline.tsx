import { GeoJSON, Pane } from "react-leaflet";
import type { FeatureCollection } from "geojson";

/** Hranice okresov nad radarom: jemná tmavá čiara, mimo zrážok presvitá svetlý podklad mapy. */
export default function RadarOutline({ geo }: { geo: FeatureCollection }) {
  return (
    <Pane name="radar-outline" style={{ zIndex: 450, pointerEvents: "none" }}>
      <GeoJSON
        data={geo}
        interactive={false}
        style={() => ({ color: "#0b1220", opacity: 0.45, weight: 0.8, fill: false })}
      />
    </Pane>
  );
}
