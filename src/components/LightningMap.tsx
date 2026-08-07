import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  GeoJSON,
  CircleMarker,
  Circle,
  Polygon as MapPolygon,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection, Polygon as GeoPolygon, MultiPolygon } from "geojson";
import { Zap } from "lucide-react";
import { useLightning, type Strike } from "@/hooks/useLightning";
import { computeStormCells, directionText, compassLabel } from "@/lib/storm-cells";
import { useIsStaff } from "@/hooks/useIsStaff";
import LightningImageExport from "@/components/LightningImageExport";

const STORM_THRESHOLD = 5;
const WINDOW_MS = 15 * 60 * 1000;

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonContains(coords: number[][][], lon: number, lat: number): boolean {
  if (!coords.length) return false;
  if (!ringContains(coords[0], lon, lat)) return false;
  for (let i = 1; i < coords.length; i++) {
    if (ringContains(coords[i], lon, lat)) return false; // hole
  }
  return true;
}

function featureContains(feature: Feature, lon: number, lat: number): boolean {
  const geom = feature.geometry as GeoPolygon | MultiPolygon | undefined;
  if (!geom) return false;
  if (geom.type === "Polygon") return polygonContains(geom.coordinates as number[][][], lon, lat);
  if (geom.type === "MultiPolygon") {
    return (geom.coordinates as number[][][][]).some((poly) => polygonContains(poly, lon, lat));
  }
  return false;
}

function featureCentroid(feature: Feature): [number, number] | null {
  try {
    const c = L.geoJSON(feature).getBounds().getCenter();
    return [c.lat, c.lng];
  } catch {
    return null;
  }
}

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

export default function LightningMap() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [tick, setTick] = useState(0);
  const { isStaff } = useIsStaff();

  const resolveOkres = useCallback(
    (lat: number, lon: number): string | null => {
      if (!geo) return null;
      const feature = geo.features.find((f) => featureContains(f, lon, lat));
      return (feature?.properties as { name?: string } | undefined)?.name ?? null;
    },
    [geo],
  );

  const strikes = useLightning(true, true, resolveOkres);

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

  // periodic re-render so ages/fading and counts stay fresh
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 20_000);
    return () => window.clearInterval(t);
  }, []);

  const recent = useMemo(() => {
    const cutoff = Date.now() - WINDOW_MS;
    return strikes.filter((s) => s.time >= cutoff);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strikes, tick]);

  // strike counts per okres
  const counts = useMemo(() => {
    if (!geo) return {} as Record<string, { name: string; count: number; center: [number, number] | null }>;
    const map: Record<string, { name: string; count: number; center: [number, number] | null }> = {};
    for (const s of recent) {
      const feature = geo.features.find((f) => featureContains(f, s.lon, s.lat));
      if (!feature) continue;
      const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
      if (!name) continue;
      const key = normalize(name);
      if (!map[key]) map[key] = { name, count: 0, center: featureCentroid(feature) };
      map[key].count += 1;
    }
    return map;
  }, [recent, geo]);

  const styleFn = (feature?: Feature) => {
    void feature;
    // okresy slúžia len ako podklad – vyfarbuje sa iba plocha búrkovej bunky
    return { color: "#ffffff", weight: 1, fillColor: "#334155", fillOpacity: 0.45 };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const count = counts[normalize(name)]?.count ?? 0;
    layer.bindTooltip(
      `<div class="reports-tt">
         <div class="reports-tt-title">⚡ Okres ${escapeHtml(name)}</div>
         <div class="reports-tt-sub">${count} výbojov za 15 min</div>
       </div>`,
      { sticky: true, direction: "top", opacity: 1, className: "reports-tooltip" },
    );
  };

  const stormy = Object.values(counts)
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  // búrkové bunky (zhluky výbojov) + odhad smeru pohybu
  const cells = useMemo(() => computeStormCells(recent), [recent]);

  /** malá šípka na konci trajektórie */
  function arrowHead(from: [number, number], to: [number, number]): [number, number][][] {
    const dLat = to[0] - from[0];
    const dLon = to[1] - from[1];
    const len = Math.hypot(dLat, dLon) || 1;
    const ux = dLat / len;
    const uy = dLon / len;
    const size = len * 0.22;
    const wing = (angle: number): [number, number] => {
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      return [to[0] - size * (ux * ca - uy * sa), to[1] - size * (uy * ca + ux * sa)];
    };
    return [
      [to, wing(0.45)],
      [to, wing(-0.45)],
    ];
  }

  return (
    <>
      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-[#0b1015] aspect-[2/1]">
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "#0b1015" }}
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          zoomSnap={0.1}
        >
          {geo ? (
            <>
              <FitToBounds data={geo} />
              <GeoJSON
                key={`lightning-${stormy.map((s) => `${s.name}:${s.count}`).join(",")}`}
                data={geo}
                style={styleFn}
                onEachFeature={onEach}
              />
            </>
          ) : null}

          {cells.map((cell) => (
            <div key={cell.id} style={{ display: "contents" }}>
              {cell.hull.length >= 3 ? (
                <MapPolygon
                  positions={cell.hull}
                  pathOptions={{
                    color: "#fbbf24",
                    weight: 2,
                    fillColor: cell.count >= STORM_THRESHOLD ? "#f59e0b" : "#eab308",
                    fillOpacity: 0.35,
                  }}
                >
                  <Tooltip sticky direction="top" opacity={1}>
                    ⚡ {cell.count} výbojov · {directionText(cell)}
                  </Tooltip>
                </MapPolygon>
              ) : (
                <Circle
                  center={cell.center}
                  radius={cell.radiusKm * 1000}
                  pathOptions={{
                    color: "#fbbf24",
                    weight: 2,
                    fillColor: "#eab308",
                    fillOpacity: 0.3,
                  }}
                >
                  <Tooltip sticky direction="top" opacity={1}>
                    ⚡ {cell.count} výbojov · {directionText(cell)}
                  </Tooltip>
                </Circle>
              )}
              {cell.arrowTo ? (
                <>
                  <Polyline
                    positions={[cell.center, cell.arrowTo]}
                    pathOptions={{ color: "#ffffff", weight: 3, opacity: 0.9 }}
                  />
                  {arrowHead(cell.center, cell.arrowTo).map((seg, i) => (
                    <Polyline
                      key={`${cell.id}-head-${i}`}
                      positions={seg}
                      pathOptions={{ color: "#ffffff", weight: 3, opacity: 0.9 }}
                    />
                  ))}
                </>
              ) : null}
            </div>
          ))}

          {recent.map((s: Strike) => {
            const ageMin = (Date.now() - s.time) / 60000;
            const opacity = Math.max(0.2, 1 - ageMin / 15);
            return (
              <CircleMarker
                key={s.id}
                center={[s.lat, s.lon]}
                radius={ageMin < 1 ? 6 : 4}
                pathOptions={{
                  color: ageMin < 1 ? "#ffffff" : "#fde047",
                  weight: 1.5,
                  fillColor: "#facc15",
                  fillOpacity: opacity,
                  opacity,
                }}
              >
                <Tooltip direction="top" offset={[0, -4]} opacity={0.9}>
                  ⚡{" "}
                  {new Date(s.time).toLocaleTimeString("sk-SK", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </Tooltip>
              </CircleMarker>
            );
          })}
        </MapContainer>

        <div className="pointer-events-none absolute left-2 top-2 z-[500] rounded-lg border border-border/70 bg-background/85 px-3 py-2 text-xs shadow-lg backdrop-blur">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <Zap className="h-3.5 w-3.5 text-yellow-400" />
            {recent.length} výbojov / 15 min
          </div>
        </div>
      </div>

      {cells.length ? (
        <div className="mt-3 rounded-lg border border-yellow-400/40 bg-yellow-400/5 px-3 py-2 text-xs">
          <div className="mb-1.5 font-medium text-foreground/90">
            Búrkové bunky a smer pohybu
          </div>
          <ul className="space-y-1">
            {cells.map((cell, i) => (
              <li key={cell.id} className="text-muted-foreground">
                <span className="font-medium text-yellow-200">Bunka {i + 1}</span> · {cell.count}{" "}
                výbojov ·{" "}
                {cell.bearing != null ? (
                  <>
                    postupuje na <span className="text-foreground">{compassLabel(cell.bearing)}</span>
                    {cell.speedKmh ? ` (~${Math.round(cell.speedKmh)} km/h)` : ""}
                  </>
                ) : (
                  "smer sa zatiaľ nedá určiť"
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {isStaff ? (
        <div className="mt-3 flex justify-end">
          <LightningImageExport
            cells={cells}
            strikes={recent.map((s) => ({ lat: s.lat, lon: s.lon, time: s.time }))}
            windowMinutes={15}
          />
        </div>
      ) : null}

      <div className="mt-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs">
        {stormy.length ? (
          <>
            <div className="mb-1.5 font-medium text-foreground/90">Búrková aktivita podľa okresov</div>
            <div className="flex flex-wrap gap-1.5">
              {stormy.map((s) => (
                <span
                  key={s.name}
                  className={`rounded-full border px-2 py-0.5 ${
                    s.count >= STORM_THRESHOLD
                      ? "border-yellow-400/60 bg-yellow-400/15 text-yellow-200"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {s.name} · {s.count}
                </span>
              ))}
            </div>
          </>
        ) : (
          <span className="text-muted-foreground">
            Momentálne nie sú nad Slovenskom zaznamenané žiadne blesky.
          </span>
        )}
      </div>
    </>
  );
}