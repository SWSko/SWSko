import { logError } from "@/lib/log-error";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useHeatMode } from "@/lib/heat";
import { snowColor } from "@/lib/snow";
import { snowHeatPoints } from "@/lib/snow-image-common";
import { refitOnRotate } from "@/lib/map-rotate";

export type SnowPoint = {
  id: string;
  lat: number;
  lon: number;
  depth: number;
  lokalita: string;
  okres: string | null;
  created_at: string;
  note: string;
  photo?: string | null | undefined;
  elevation?: number | null | undefined;
};

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const fit = () =>
      map.fitBounds(L.geoJSON(data).getBounds(), { padding: [8, 8], animate: false });
    fit();
    return refitOnRotate(map, fit);
  }, [data, map]);
  return null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    timeZone: "Europe/Bratislava",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

type Cluster = {
  key: string;
  pts: SnowPoint[];
  lat: number;
  lon: number;
  min: number;
  max: number;
};

/** Zhluky hlásení s rozsahom min–max; po priblížení sa rozpadnú na jednotlivé miesta. */
function SnowMarkers({ points, compact }: { points: SnowPoint[]; compact: boolean }) {
  const map = useMap();
  const [tick, setTick] = useState(0);
  useMapEvents({ zoomend: () => setTick((t) => t + 1) });
  const clusters = useMemo<Cluster[]>(() => {
    void tick;
    const radius = map.getZoom() >= 10 ? 0 : compact ? 42 : 55;
    const sorted = [...points].sort((x, y) => y.depth - x.depth);
    const groups: { c: L.Point; pts: SnowPoint[] }[] = [];
    for (const p of sorted) {
      const pt = map.latLngToLayerPoint([p.lat, p.lon]);
      const g = radius > 0 ? groups.find((q) => q.c.distanceTo(pt) < radius) : undefined;
      if (g) g.pts.push(p);
      else groups.push({ c: pt, pts: [p] });
    }
    return groups.map((g) => {
      const d = g.pts.map((p) => p.depth);
      return {
        key: g.pts.map((p) => p.id).join(","),
        pts: g.pts,
        lat: g.pts.reduce((a, p) => a + p.lat, 0) / g.pts.length,
        lon: g.pts.reduce((a, p) => a + p.lon, 0) / g.pts.length,
        min: Math.min(...d),
        max: Math.max(...d),
      };
    });
  }, [points, compact, map, tick]);
  return (
    <>
      {clusters.map((c) => {
        if (c.pts.length > 1) {
          const label = c.min === c.max ? `${c.max}` : `${c.min}–${c.max}`;
          const fs = compact ? 10 : 12;
          return (
            <Marker
              key={c.key}
              zIndexOffset={1000 + c.max * 10}
              position={[c.lat, c.lon]}
              eventHandlers={{
                click: () =>
                  map.fitBounds(
                    L.latLngBounds(c.pts.map((p) => [p.lat, p.lon] as [number, number])),
                    { padding: [40, 40], maxZoom: 11 },
                  ),
              }}
              icon={L.divIcon({
                className: "sws-temp-label",
                html: `<span style="display:inline-flex;align-items:center;gap:4px;transform:translate(-50%,-50%);padding:2px 7px;border-radius:999px;background:rgba(7,11,20,.88);border:2px solid ${c.max > 0 ? snowColor(c.max) : "rgba(255,255,255,.45)"};color:#fff;font-weight:800;font-size:${fs}px;white-space:nowrap;cursor:pointer">${label} cm<span style="font-weight:600;font-size:${fs - 2}px;opacity:.65">·${c.pts.length}</span></span>`,
                iconSize: [0, 0],
                iconAnchor: [0, 0],
              })}
            />
          );
        }
        const p = c.pts[0];
        if (!p) return null;
        const old = Date.now() - new Date(p.created_at).getTime() > 12 * 3600_000;
        return (
          <Marker
            key={p.id}
            zIndexOffset={p.depth * 10}
            position={[p.lat, p.lon]}
            icon={L.divIcon({
              className: "sws-temp-label",
              html: `<span style="display:inline-block;transform:translate(-50%,-50%);padding:1px 6px;border-radius:10px;background:rgba(7,11,20,.85);border:2px solid ${p.depth > 0 ? snowColor(p.depth) : "rgba(255,255,255,.45)"};color:#fff;font-weight:800;font-size:${compact ? 10 : 12}px;white-space:nowrap;opacity:${old ? 0.6 : 1}">${p.depth} cm</span>`,
              iconSize: [0, 0],
              iconAnchor: [0, 0],
            })}
          >
            <MapInfo className="">
              <strong>{p.lokalita}</strong>
              {p.okres ? <span> · okres {p.okres}</span> : null}
              <div className="text-base font-bold">{p.depth} cm snehu</div>
              <div className="text-xs">{fmt(p.created_at)}</div>
              {p.elevation != null ? <div className="text-xs">{p.elevation} m n. m.</div> : null}
              {p.note ? <div className="mt-1 text-xs">{p.note}</div> : null}
              {p.photo ? (
                <a href={p.photo} target="_blank" rel="noreferrer">
                  <img
                    src={p.photo}
                    alt={`Sneh: ${p.lokalita}`}
                    loading="lazy"
                    className="mt-2 max-h-40 w-48 rounded object-cover"
                  />
                </a>
              ) : null}
            </MapInfo>
          </Marker>
        );
      })}
    </>
  );
}

/** Mapa nahlásenej snehovej pokrývky: body s výškou v cm alebo súvislá plocha. */
/** Meranie výšky snehu z automatickej stanice SHMÚ. */
export type StationSnow = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  depth: number;
  obsTime: string;
};

const stationTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("sk-SK", {
    timeZone: "Europe/Bratislava",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function SnowMap({
  points,
  stations = [],
}: {
  points: SnowPoint[];
  stations?: StationSnow[];
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [heat, setHeat] = useHeatMode("snow");
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setGeo(d))
      .catch(logError("SnowMap"));
    return () => {
      cancel = true;
    };
  }, []);

  const heatPoints = useMemo<HeatPoint[]>(
    // Rodič posiela iba vybraný zdroj; rovnaké body určujú aj plochu snehu.
    () => snowHeatPoints([...points, ...stations]),
    [points, stations],
  );

  return (
    <>
      <HeatToggle on={heat} onChange={setHeat} />
      <div className="relative z-0 w-full overflow-hidden rounded-xl aspect-[4/3] sm:aspect-[2/1]">
        {geo ? (
          <MapContainer
            center={[48.7, 19.7]}
            zoom={7}
            zoomSnap={0.25}
            scrollWheelZoom={false}
            attributionControl={false}
            style={{ height: "100%", width: "100%", background: "transparent" }}
          >
            <NeighborBackdrop />
            <FitToBounds data={geo} />
            <GeoJSON
              key={heat ? "heat" : "plain"}
              data={geo}
              style={() => ({ ...DISTRICT_BASE_STYLE, ...(heat ? { fillOpacity: 0 } : {}) })}
            />
            {heat ? (
              <HeatLayer
                points={heatPoints}
                clip={geo}
                stops={HEAT_SCALES.snow}
                maxKm={25}
                power={2.5}
              />
            ) : null}
            <SnowMarkers points={points} compact={compact} />
            {stations.map((st) => (
              <Marker
                key={`st-${st.id}`}
                position={[st.lat, st.lon]}
                icon={L.divIcon({
                  className: "sws-temp-label",
                  // Stanica SHMÚ: hranatý štítok s prerušovaným okrajom, odlíšený od hlásení ľudí.
                  html: `<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:rgba(7,11,20,.9);border:2px dashed ${snowColor(st.depth)};color:#fff;font-weight:700;font-size:11px;white-space:nowrap">${Math.round(st.depth)} cm</span>`,
                  iconSize: [50, 20],
                  iconAnchor: [25, 10],
                })}
              >
                <MapInfo className="">
                  <strong>{st.name}</strong>
                  <div className="text-xs">automatická stanica SHMÚ</div>
                  <div className="text-base font-bold">{Math.round(st.depth)} cm snehu</div>
                  <div className="text-xs">meranie o {stationTime(st.obsTime)}</div>
                </MapInfo>
              </Marker>
            ))}
            <MapFullscreen />
          </MapContainer>
        ) : null}
      </div>
    </>
  );
}
