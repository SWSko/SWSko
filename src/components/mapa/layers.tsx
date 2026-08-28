import { useEffect } from "react";
import { GeoJSON, ImageOverlay, CircleMarker, Circle, Marker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import type { PrecipGrid } from "@/lib/precip-field";
import type { PrecipAnalysis } from "@/lib/precip-cells";
import type { Strike } from "@/hooks/useLightning";
import type { WindGust } from "@/lib/wind.functions";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import type { Report } from "@/lib/reports.functions";
import { javBreakdown, styleForJav } from "@/lib/jav-style";
import { radiusKmForJav, FALLBACK_RADIUS_KM, FALLBACK_OPACITY } from "@/lib/report-extent";

export type ShmuFrameFile = { file: string; time: string };

/** Prispôsobí zobrazenie hraniciam Slovenska (a povolí primerané približovanie). */
export function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (!size.x || !size.y) return; // kontajner ešte nemá rozmery
      map.setMinZoom(0);
      map.setMaxBounds(null as unknown as L.LatLngBoundsExpression);
      map.fitBounds(bounds, { padding: [10, 10], animate: false });
      map.setMaxBounds(bounds.pad(0.4));
      map.setMinZoom(map.getZoom());
    };
    fit();
    const t = window.setTimeout(fit, 200);
    const t2 = window.setTimeout(fit, 900);
    const ro = new ResizeObserver(() => fit());
    ro.observe(map.getContainer());
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
      ro.disconnect();
    };
  }, [data, map]);

  return null;
}

/** Radarová mozaika SHMÚ vrátane extrapolovaných (predpovedaných) snímok. */
export function RadarLayer({
  frames,
  index,
  forecast,
}: {
  frames: ShmuFrameFile[];
  index: number;
  /** posun poslednej snímky pre budúci čas (v stupňoch), null = história */
  forecast: { dLat: number; dLon: number } | null;
}) {
  if (!frames.length) return null;
  const last = frames[frames.length - 1];

  if (forecast) {
    const bounds: L.LatLngBoundsExpression = [
      [SHMU_BOUNDS.south + forecast.dLat, SHMU_BOUNDS.west + forecast.dLon],
      [SHMU_BOUNDS.north + forecast.dLat, SHMU_BOUNDS.east + forecast.dLon],
    ];
    return (
      <ImageOverlay
        key="radar-forecast"
        url={`/api/public/radar/shmu/image?f=${encodeURIComponent(last.file)}`}
        bounds={bounds}
        opacity={0.65}
        zIndex={450}
        className="radar-overlay-vivid"
      />
    );
  }

  return (
    <>
      {frames.map((f, i) => (
        <ImageOverlay
          key={f.file}
          url={`/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}`}
          bounds={
            [
              [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
              [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
            ] as L.LatLngBoundsExpression
          }
          opacity={i === index ? 1 : 0}
          zIndex={400 + i}
          className="radar-overlay-vivid"
        />
      ))}
    </>
  );
}

/** Plochy zrážok z radarovej mriežky. */
export function PrecipLayer({
  grid,
  analysis,
}: {
  grid: PrecipGrid | null;
  analysis: PrecipAnalysis | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (!grid || !analysis) return;
    const canvas = document.createElement("canvas");
    canvas.width = grid.cols;
    canvas.height = grid.rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(grid.cols, grid.rows);
    for (const cell of analysis.cells) {
      for (const p of cell.pixels) {
        const [r, g, b] = p.level === 2 ? [244, 63, 94] : [56, 189, 248];
        const o = p.idx * 4;
        img.data[o] = r;
        img.data[o + 1] = g;
        img.data[o + 2] = b;
        img.data[o + 3] = p.level === 2 ? 215 : 165;
      }
    }
    ctx.putImageData(img, 0, 0);
    const bounds = L.latLngBounds(
      [grid.latOf(grid.rows - 0.5), grid.lonOf(-0.5)],
      [grid.latOf(-0.5), grid.lonOf(grid.cols - 0.5)],
    );
    const overlay = L.imageOverlay(canvas.toDataURL(), bounds, {
      opacity: 1,
      interactive: false,
      className: "precip-raster",
    }).addTo(map);
    return () => {
      overlay.remove();
    };
  }, [grid, analysis, map]);
  return null;
}

/** Výboje za posledných 15 minút. */
export function LightningLayer({ strikes }: { strikes: Strike[] }) {
  const now = Date.now();
  return (
    <>
      {strikes.map((s) => {
        const age = Math.max(0, Math.min(1, (now - s.time) / (15 * 60 * 1000)));
        return (
          <CircleMarker
            key={s.id}
            center={[s.lat, s.lon]}
            radius={4}
            pathOptions={{
              color: "#fde047",
              weight: 1,
              fillColor: "#facc15",
              fillOpacity: 0.9 - age * 0.65,
              opacity: 0.9 - age * 0.6,
            }}
          />
        );
      })}
    </>
  );
}

/** Nárazy vetra podľa staníc. */
export function WindLayer({ gusts }: { gusts: WindGust[] }) {
  return (
    <>
      {gusts.map((g) => {
        const level = windLevel(g.gust);
        if (level === "none") return null;
        const color = WIND_LEVEL_COLOR[level];
        return (
          <CircleMarker
            key={g.id}
            center={[g.lat, g.lon]}
            radius={5 + Math.min(10, (g.gust - 10) * 0.5)}
            pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.35 }}
          >
            <Tooltip direction="top">
              <span className="text-xs font-medium">
                {g.name}: {toKmh(g.gust)} km/h
              </span>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
}

function clusterIcon(group: Report[]): L.DivIcon {
  const breakdown = javBreakdown(group);
  const shown = breakdown.slice(0, 3);
  const rest = breakdown.length - shown.length;
  const emojis =
    shown.map((b) => `<span class="reports-jav-emoji">${b.emoji}</span>`).join("") +
    (rest > 0 ? `<span class="reports-jav-more">+${rest}</span>` : "");
  const badge =
    group.length > 1
      ? `<span class="reports-jav-count">${group.length > 99 ? "99+" : group.length}</span>`
      : "";
  const width = 26 + (shown.length - 1) * 16 + (rest > 0 ? 16 : 0);
  return L.divIcon({
    className: "reports-jav-marker",
    html: `<span class="reports-jav-pin" style="--pin:${breakdown[0].color}">${emojis}${badge}</span>`,
    iconSize: [width, 26],
    iconAnchor: [width / 2, 13],
  });
}

/** Komunitné hlásenia — značky a plochy dosahu javu. */
export function ReportsLayer({
  reports,
  zoom,
  onSelect,
}: {
  reports: Report[];
  zoom: number;
  onSelect: (group: Report[]) => void;
}) {
  const withCoords = reports.filter((r) => r.lat != null && r.lon != null);
  const cell = 0.55 / Math.pow(2, Math.max(0, zoom - 7));
  const buckets = new Map<string, Report[]>();
  for (const r of withCoords) {
    const k = `${Math.round(Number(r.lat) / cell)}:${Math.round(Number(r.lon) / cell)}`;
    const arr = buckets.get(k);
    if (arr) arr.push(r);
    else buckets.set(k, [r]);
  }

  return (
    <>
      {withCoords.map((r) => {
        const { color } = styleForJav(r.typ_javu);
        return (
          <Circle
            key={`area-${r.id}`}
            center={[Number(r.lat), Number(r.lon)]}
            radius={radiusKmForJav(r.typ_javu) * 1000}
            pathOptions={{
              color,
              weight: 1.5,
              fillColor: color,
              fillOpacity: 0.28,
              opacity: 0.75,
            }}
          />
        );
      })}
      {[...buckets.entries()].map(([k, group]) => {
        const lat = group.reduce((s, r) => s + Number(r.lat), 0) / group.length;
        const lon = group.reduce((s, r) => s + Number(r.lon), 0) / group.length;
        const sorted = [...group].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        return (
          <Marker
            key={k}
            position={[lat, lon]}
            icon={clusterIcon(sorted)}
            eventHandlers={{ click: () => onSelect(sorted) }}
          />
        );
      })}
    </>
  );
}

export const DISTRICTS_STYLE = { ...DISTRICT_BASE_STYLE };
export { GeoJSON };
export const FALLBACK = { FALLBACK_RADIUS_KM, FALLBACK_OPACITY };
