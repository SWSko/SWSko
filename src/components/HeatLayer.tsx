import { useEffect } from "react";
import { Hash } from "lucide-react";
import { useHeatMode, useMapValues, type HeatKind } from "@/lib/heat";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection, Position } from "geojson";

export type HeatPoint = { lat: number; lon: number; v: number };
import { colorAt, HEAT_SCALES, type HeatStops } from "@/lib/heat";

export { HEAT_SCALES };
export type { HeatStops };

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
  maxKm,
  power = 1.2,
  minValue,
  frame,
}: {
  points: HeatPoint[];
  clip: FeatureCollection;
  stops: HeatStops;
  mode?: "field" | "density";
  opacity?: number;
  radiusKm?: number;
  /** Pri plochách z riedkych hlásení: farba len do tejto vzdialenosti od najbližšieho bodu (km). */
  maxKm?: number;
  /** Exponent interpolácie (vyšší = lokálnejšie hodnoty, menej rozmazania). */
  power?: number;
  /** Pod touto hodnotou sa pixel nefarbí (napr. 0,1 mm = sucho). */
  minValue?: number;
  /** obmedzenie plátna na výrez (napr. Slovensko a okolie), keď `clip` siaha ďalej */
  frame?: { south: number; west: number; north: number; east: number };
}) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) return;
    if (!map.getPane("heat")) {
      // Pod hranicami okresov (overlayPane 400), nad podkladom.
      map.createPane("heat").style.zIndex = "350";
    }
    const full = L.geoJSON(clip).getBounds();
    const bounds = frame
      ? L.latLngBounds(
          [Math.max(full.getSouth(), frame.south), Math.max(full.getWest(), frame.west)],
          [Math.min(full.getNorth(), frame.north), Math.min(full.getEast(), frame.east)],
        )
      : full;
    const crs = L.CRS.EPSG3857;
    const nw = crs.latLngToPoint(bounds.getNorthWest(), ZOOM);
    const se = crs.latLngToPoint(bounds.getSouthEast(), ZOOM);
    // rovnaká hustota pixelov ako pri samotnom Slovensku (600 px na ~5,7° dĺžky),
    // aby bola plocha vo väčšom výreze rovnako ostrá
    const W = Math.max(600, Math.min(2400, Math.round((bounds.getEast() - bounds.getWest()) * 105)));
    const scale = W / (se.x - nw.x);
    const H = Math.max(1, Math.round((se.y - nw.y) * scale));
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
      // Pixely na km (podľa stredu územia) pre obmedzenie plochy okolo bodov.
      const cen = bounds.getCenter();
      const pxKm = Math.abs(px(cen.lat + 1 / 111, cen.lng)[1] - px(cen.lat, cen.lng)[1]);
      const maxPx = maxKm ? maxKm * pxKm : Infinity;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          let n = 0, d = 0, near = Infinity;
          for (const [qx, qy, v] of pts) {
            const d2 = (qx - x) ** 2 + (qy - y) ** 2;
            if (d2 < near) near = d2;
            const w = 1 / Math.max(1, d2) ** power;
            n += w * v;
            d += w;
          }
          // Ďaleko od hlásení plocha postupne mizne (žiadne údaje = žiadna farba).
          const dist = Math.sqrt(near);
          const fade = dist <= maxPx * 0.6 ? 1 : Math.max(0, 1 - (dist - maxPx * 0.6) / (maxPx * 0.4));
          if (fade <= 0) continue;
          const val = n / d;
          if (minValue != null && val < minValue) continue;
          const a = Math.round(255 * fade);
          const [r, g, b] = colorAt(stops, val);
          for (let yy = 0; yy < step && y + yy < H; yy++)
            for (let xx = 0; xx < step && x + xx < W; xx++) {
              const i = ((y + yy) * W + x + xx) * 4;
              img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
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
  }, [map, points, clip, frame, stops, mode, opacity, radiusKm, maxKm, power, minValue]);

  return null;
}

/** Prepínač „Body / Plocha" nad mapou. */
export function HeatToggle({
  on,
  onChange,
  labels = ["Body", "Plocha"],
  withValues = false,
  className = "",
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  labels?: [string, string];
  /** Pri ploche ponúkne vypnutie čísel staníc (vietor, teplota). */
  withValues?: boolean;
  className?: string;
}) {
  const [values, setValues] = useMapValues();
  return (
    <div className={`mb-2 flex flex-wrap items-center justify-end gap-1.5 ${className}`}>
    <div
      role="group"
      aria-label="Spôsob zobrazenia"
      className="flex overflow-hidden rounded-full border border-border/70 bg-card/60 text-xs font-semibold"
    >
      {[false, true].map((v) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={on === v}
          onClick={() => onChange(v)}
          className={`min-h-8 px-2.5 sm:min-h-9 sm:px-3 ${on === v ? "bg-primary text-primary-foreground" : "text-foreground"}`}
        >
          {labels[v ? 1 : 0]}
        </button>
      ))}
    </div>
    {withValues && on ? (
      <button
        type="button"
        aria-pressed={values}
        onClick={() => setValues(!values)}
        title={values ? "Skryť hodnoty staníc" : "Zobraziť hodnoty staníc"}
        className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold sm:min-h-9 sm:px-3 ${
          values
            ? "border-primary/60 bg-primary text-primary-foreground"
            : "border-border/70 bg-card/60 text-foreground"
        }`}
      >
        <Hash className="h-3.5 w-3.5" />
        Hodnoty
      </button>
    ) : null}
    </div>
  );
}

/** Prepínač napojený na zdieľaný stav – pre rodičov máp, ktoré vypĺňajú celý box (teplota). */
export function HeatModeToggle({
  kind,
  ...rest
}: { kind: HeatKind } & Omit<Parameters<typeof HeatToggle>[0], "on" | "onChange">) {
  const [on, setOn] = useHeatMode(kind);
  return <HeatToggle on={on} onChange={setOn} {...rest} />;
}
