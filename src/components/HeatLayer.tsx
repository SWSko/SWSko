import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection, Position } from "geojson";

export type HeatPoint = { lat: number; lon: number; v: number };
export type HeatStops = [number, string][];

/** Zastávky farebných škál pre heat mapy (hodnota → farba). */
export const HEAT_SCALES = {
  temp: [[-15, "#2B4CC9"], [-6, "#4FA3FF"], [0, "#7DE0C3"], [5, "#F5E35A"], [15, "#F7811E"], [30, "#E8141B"], [38, "#7A0A0A"]] as HeatStops,
  wind: [[5, "#1D4ED8"], [20, "#22D3EE"], [40, "#A3E635"], [65, "#FDE047"], [85, "#F97316"], [110, "#B91C1C"]] as HeatStops,
  precip: [[0, "#2E5A1C"], [5, "#22E61E"], [10, "#3FF0F0"], [30, "#1A1AE6"], [50, "#F01EF0"], [75, "#F01414"], [100, "#6E0A0A"]] as HeatStops,
  lightning: [[0.05, "#3A1C71"], [0.3, "#D76D77"], [0.6, "#FFAF7B"], [1, "#FFF3B0"]] as HeatStops,
  reports: [[0.05, "#1E3A8A"], [0.3, "#7C3AED"], [0.6, "#EC4899"], [1, "#FDE68A"]] as HeatStops,
};

function rgb(h: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
function colorAt(stops: HeatStops, v: number): [number, number, number] {
  if (v <= stops[0]![0]) return rgb(stops[0]![1]);
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]!;
    if (v <= b) {
      const [a, ca] = stops[i - 1]!;
      const t = (v - a) / (b - a);
      const x = rgb(ca), y = rgb(cb);
      return [0, 1, 2].map((k) => Math.round(x[k]! + (y[k]! - x[k]!) * t)) as [number, number, number];
    }
  }
  return rgb(stops[stops.length - 1]![1]);
}

const ZOOM = 9; // pevné priblíženie na prepočet súradníc do pixelov plátna

/**
 * Heat mapa ako obrázok nad mapou, orezaný na územie z `clip` (okresy krajiny).
 * `field` = plocha interpolovaná zo staníc (teplota, vietor, zrážky),
 * `density` = hustota bodov (blesky, hlásenia).
 */
export default function HeatLayer({
  points,
  clip,
  stops,
  mode = "field",
  opacity = 0.75,
  radiusKm = 18,
}: {
  points: HeatPoint[];
  clip: FeatureCollection;
  stops: HeatStops;
  mode?: "field" | "density";
  opacity?: number;
  radiusKm?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) return;
    if (!map.getPane("heat")) {
      // Pod hranicami okresov (overlayPane 400), nad podkladom.
      map.createPane("heat").style.zIndex = "350";
    }
    const bounds = L.geoJSON(clip).getBounds();
    const crs = L.CRS.EPSG3857;
    const nw = crs.latLngToPoint(bounds.getNorthWest(), ZOOM);
    const se = crs.latLngToPoint(bounds.getSouthEast(), ZOOM);
    const scale = 600 / (se.x - nw.x);
    const W = 600, H = Math.max(1, Math.round((se.y - nw.y) * scale));
    const px = (lat: number, lon: number) => {
      const p = crs.latLngToPoint(L.latLng(lat, lon), ZOOM);
      return [(p.x - nw.x) * scale, (p.y - nw.y) * scale] as const;
    };
    const pts = points.map((p) => [...px(p.lat, p.lon), p.v] as const);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(W, H);

    if (mode === "field") {
      const step = 3;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          let n = 0, d = 0;
          for (const [qx, qy, v] of pts) {
            const w = 1 / Math.max(1, (qx - x) ** 2 + (qy - y) ** 2) ** 1.2;
            n += w * v;
            d += w;
          }
          const [r, g, b] = colorAt(stops, n / d);
          for (let yy = 0; yy < step && y + yy < H; yy++)
            for (let xx = 0; xx < step && x + xx < W; xx++) {
              const i = ((y + yy) * W + x + xx) * 4;
              img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
            }
        }
      }
      ctx.putImageData(img, 0, 0);
    } else {
      // Polomer v pixeloch z km (1° zemepisnej šírky ≈ 111 km).
      const c = bounds.getCenter();
      const r = Math.max(4, Math.abs(px(c.lat + radiusKm / 111, c.lng)[1] - px(c.lat, c.lng)[1]));
      const acc = document.createElement("canvas");
      acc.width = W; acc.height = H;
      const a = acc.getContext("2d")!;
      const weight = Math.min(0.5, 6 / Math.sqrt(pts.length + 1));
      for (const [x, y, v] of pts) {
        const g = a.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${weight * (v || 1)})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        a.fillStyle = g;
        a.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const dens = a.getImageData(0, 0, W, H);
      for (let i = 0; i < dens.data.length; i += 4) {
        const v = dens.data[i + 3]! / 255;
        if (v < 0.03) continue;
        const [rr, gg, bb] = colorAt(stops, v);
        img.data[i] = rr; img.data[i + 1] = gg; img.data[i + 2] = bb;
        img.data[i + 3] = Math.min(255, 70 + v * 200);
      }
      ctx.putImageData(img, 0, 0);
    }

    // Orezanie na územie krajiny.
    const clipCanvas = document.createElement("canvas");
    clipCanvas.width = W;
    clipCanvas.height = H;
    const cc = clipCanvas.getContext("2d")!;
    cc.beginPath();
    const ring = (coords: Position[]) =>
      coords.forEach(([lon, lat], i) => {
        const [x, y] = px(lat!, lon!);
        if (i) cc.lineTo(x, y);
        else cc.moveTo(x, y);
      });
    for (const f of clip.features) {
      const g = f.geometry;
      if (g?.type === "Polygon") g.coordinates.forEach(ring);
      else if (g?.type === "MultiPolygon") g.coordinates.forEach((p) => p.forEach(ring));
    }
    cc.clip("evenodd");
    cc.drawImage(canvas, 0, 0);

    const overlay = L.imageOverlay(clipCanvas.toDataURL(), bounds, {
      opacity,
      pane: "heat",
      interactive: false,
    }).addTo(map);
    return () => {
      overlay.remove();
    };
  }, [map, points, clip, stops, mode, opacity, radiusKm]);

  return null;
}

/** Prepínač „Body / Plocha" nad mapou. */
export function HeatToggle({
  on,
  onChange,
  labels = ["Body", "Plocha"],
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  labels?: [string, string];
}) {
  return (
    <div
      role="group"
      aria-label="Spôsob zobrazenia"
      className="absolute right-2 top-2 z-[500] flex overflow-hidden rounded-full border border-border/70 bg-background/85 text-xs font-semibold shadow-lg backdrop-blur"
    >
      {[false, true].map((v) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={on === v}
          onClick={() => onChange(v)}
          className={`min-h-9 px-3 ${on === v ? "bg-primary text-primary-foreground" : "text-foreground"}`}
        >
          {labels[v ? 1 : 0]}
        </button>
      ))}
    </div>
  );
}
