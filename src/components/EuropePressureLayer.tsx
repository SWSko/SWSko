import { useMemo } from "react";
import { Marker, Polyline, Tooltip } from "react-leaflet";
import L from "leaflet";
import type { SynopticFrame } from "@/lib/synoptic";
import { synopticColors } from "@/lib/synoptic-drawing";

export default function EuropePressureLayer({ frame }: { frame: SynopticFrame }) {
  const colors = useMemo(synopticColors, []);
  return <>
    {frame.isobars.map((line, i) => <Polyline key={`${frame.validTime}-${line.value}-${i}`} pane="synoptic" positions={line.points} interactive={false} pathOptions={{ color: colors.pressure, weight: line.value % 10 === 0 ? 1.8 : 1.2, opacity: 0.85 }}>
      <Tooltip permanent direction="center" className="europe-isobar-label">{line.value}</Tooltip>
    </Polyline>)}
    {frame.centers.map((center, i) => <Marker key={`${frame.validTime}-${i}`} pane="synoptic" position={[center.lat, center.lon]} icon={L.divIcon({ className: "synoptic-pressure-center", html: `<span class="${center.kind === "high" ? "is-high" : "is-low"}"><b>${center.kind === "high" ? "V" : "N"}</b><small>${center.value}</small></span>`, iconSize: [46, 46], iconAnchor: [23, 23] })} />)}
  </>;
}