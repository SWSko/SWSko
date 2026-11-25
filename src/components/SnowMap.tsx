import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useHeatMode } from "@/lib/heat";
import { snowColor } from "@/lib/snow";
import { snowHeatPoints } from "@/lib/snow-image-common";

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
    map.fitBounds(L.geoJSON(data).getBounds(), { padding: [8, 8] });
  }, [data, map]);
  return null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", { timeZone: "Europe/Bratislava", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });


/** Zobrazí čísla len pri najvyšších hláseniach, ktoré sa neprekrývajú; ostatné ako bodky, po priblížení pribúdajú. */
function SnowMarkers({ points, compact }: { points: SnowPoint[]; compact: boolean }) {
  const map = useMap();
  const [tick, setTick] = useState(0);
  useMapEvents({ zoomend: () => setTick((t) => t + 1), moveend: () => setTick((t) => t + 1) });
  const visible = useMemo(() => {
    void tick;
    const gap = compact ? 26 : 50;
    const gapY = compact ? 24 : 26;
    const placed: L.Point[] = [];
    const ids = new Set<string>();
    const sorted = [...points].sort((x, y) => y.depth - x.depth || +new Date(y.created_at) - +new Date(x.created_at));
    for (const p of sorted) {
      const pt = map.latLngToContainerPoint([p.lat, p.lon]);
      if (placed.some((q) => Math.abs(q.x - pt.x) < gap && Math.abs(q.y - pt.y) < gapY)) continue;
      placed.push(pt);
      ids.add(p.id);
    }
    return ids;
  }, [points, compact, map, tick]);
  return (
    <>
          {points.map((p) => {
        const shown = visible.has(p.id);
        // Staršie hlásenia (nad 12 h) priesvitnejšie.
        const old = Date.now() - new Date(p.created_at).getTime() > 12 * 3600_000;
        return (
          <Marker
            key={p.id}
            zIndexOffset={(shown ? 1000 : 0) + p.depth * 10}
            position={[p.lat, p.lon]}
            icon={!shown ? L.divIcon({
              className: "sws-temp-label",
              html: `<span style="display:block;width:7px;height:7px;border-radius:50%;background:${p.depth > 0 ? snowColor(p.depth) : "rgba(255,255,255,.55)"};border:1px solid rgba(7,11,20,.9)"></span>`,
              iconSize: [7, 7],
              iconAnchor: [3.5, 3.5],
            }) : compact ? L.divIcon({
              className: "sws-temp-label",
              html: p.depth > 0
                ? `<span style="display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:${snowColor(p.depth)};border:1.5px solid rgba(7,11,20,.9);color:#070b14;font-weight:800;font-size:10px;opacity:${old ? 0.6 : 1}">${p.depth}</span>`
                : `<span style="display:block;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.55);border:1px solid rgba(7,11,20,.9)"></span>`,
              iconSize: p.depth > 0 ? [20, 20] : [7, 7],
              iconAnchor: p.depth > 0 ? [10, 10] : [3.5, 3.5],
            }) : L.divIcon({
              className: "sws-temp-label",
              html: `<span style="display:inline-block;padding:2px 7px;border-radius:10px;background:rgba(7,11,20,.85);border:2px solid ${snowColor(p.depth)};color:#fff;font-weight:800;font-size:12px;white-space:nowrap;opacity:${old ? 0.6 : 1}">${p.depth} cm</span>`,
              iconSize: [56, 22],
              iconAnchor: [28, 11],
            })}
          >
            <Popup>
              <strong>{p.lokalita}</strong>
              {p.okres ? <span> · okres {p.okres}</span> : null}
              <div className="text-base font-bold">{p.depth} cm snehu</div>
              <div className="text-xs">{fmt(p.created_at)}</div>
              {p.elevation != null ? <div className="text-xs">{p.elevation} m n. m.</div> : null}
              {p.note ? <div className="mt-1 text-xs">{p.note}</div> : null}
              {p.photo ? (
                <a href={p.photo} target="_blank" rel="noreferrer"><img src={p.photo} alt={`Sneh: ${p.lokalita}`} loading="lazy" className="mt-2 max-h-40 w-48 rounded object-cover" /></a>
              ) : null}
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

/** Mapa nahlásenej snehovej pokrývky: body s výškou v cm alebo súvislá plocha. */
export default function SnowMap({ points }: { points: SnowPoint[] }) {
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
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  const heatPoints = useMemo<HeatPoint[]>(
    () => snowHeatPoints(points),
    [points],
  );

  return (
    <div className="relative aspect-[4/3] w-full sm:aspect-[2/1] overflow-hidden rounded-xl border border-border bg-map-surface">
      {geo ? (
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          zoomSnap={0.25}
          scrollWheelZoom={false}
          attributionControl={false}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
        >
          <FitToBounds data={geo} />
          <GeoJSON
            key={heat ? "heat" : "plain"}
            data={geo}
            style={() => ({ ...DISTRICT_BASE_STYLE, ...(heat ? { fillOpacity: 0 } : {}) })}
          />
          {heat ? <HeatLayer points={heatPoints} clip={geo} stops={HEAT_SCALES.snow} maxKm={25} /> : null}
          <SnowMarkers points={points} compact={compact} />
        </MapContainer>
      ) : null}
      <HeatToggle on={heat} onChange={setHeat} />
    </div>
  );
}
