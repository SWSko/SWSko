import { Fragment } from "react";
import { Marker, Polyline, Tooltip } from "react-leaflet";
import L from "leaflet";
import type { FrontLine, FrontType, SynopticFrame } from "@/lib/synoptic";

const FRONT_COLOR: Record<FrontType, string> = {
  cold: "#38bdf8",
  warm: "#fb7185",
  occluded: "#c084fc",
};

const FRONT_LABEL: Record<FrontType, string> = {
  cold: "Studený front",
  warm: "Teplý front",
  occluded: "Oklúzny front",
};

function pathMarker(front: FrontLine, pointIndex: number) {
  const point = front.points[pointIndex];
  const next = front.points[Math.min(front.points.length - 1, pointIndex + 1)];
  const angle = Math.atan2(next[0] - point[0], next[1] - point[1]) * 180 / Math.PI;
  const symbol = front.type === "cold" ? "▲" : front.type === "warm" ? "●" : pointIndex % 2 ? "●" : "▲";
  return { point, angle, symbol };
}

export function PressureLayer({ frame }: { frame: SynopticFrame }) {
  return (
    <>
      {frame.isobars.map((line, index) => (
        <Polyline
          key={`${line.value}-${index}`}
          positions={line.points}
          pane="synoptic"
          interactive={false}
          pathOptions={{ color: "#e2e8f0", weight: line.value % 10 === 0 ? 1.8 : 1.15, opacity: 0.82 }}
        >
          {index % 2 === 0 ? <Tooltip permanent direction="center" opacity={0.9}>{line.value}</Tooltip> : null}
        </Polyline>
      ))}
      {frame.centers.map((center, index) => (
        <Marker
          key={`${center.kind}-${index}`}
          position={[center.lat, center.lon]}
          pane="synoptic"
          icon={L.divIcon({
            className: "synoptic-pressure-center",
            html: `<span class="${center.kind === "high" ? "is-high" : "is-low"}"><b>${center.kind === "high" ? "V" : "N"}</b><small>${center.value}</small></span>`,
            iconSize: [46, 46],
            iconAnchor: [23, 23],
          })}
        />
      ))}
    </>
  );
}

export function FrontsLayer({ frame }: { frame: SynopticFrame }) {
  return (
    <>
      {frame.fronts.map((front, index) => {
        const markerIndexes = front.points
          .map((_, pointIndex) => pointIndex)
          .filter((pointIndex) => pointIndex > 0 && pointIndex < front.points.length - 1 && pointIndex % 2 === 0);
        return (
          <Fragment key={`${front.type}-${index}`}>
            <Polyline
              positions={front.points}
              pane="synoptic"
              pathOptions={{ color: FRONT_COLOR[front.type], weight: 4, opacity: 0.92 }}
            >
              <Tooltip sticky>
                <span className="text-xs font-medium">
                  {FRONT_LABEL[front.type]} · automatický odhad modelu
                </span>
              </Tooltip>
            </Polyline>
            {markerIndexes.map((pointIndex) => {
              const marker = pathMarker(front, pointIndex);
              return (
                <Marker
                  key={pointIndex}
                  position={marker.point}
                  pane="synoptic"
                  interactive={false}
                  icon={L.divIcon({
                    className: "synoptic-front-symbol",
                    html: `<span style="color:${FRONT_COLOR[front.type]};transform:rotate(${marker.angle}deg)">${marker.symbol}</span>`,
                    iconSize: [18, 18],
                    iconAnchor: [9, 9],
                  })}
                />
              );
            })}
          </Fragment>
        );
      })}
    </>
  );
}
