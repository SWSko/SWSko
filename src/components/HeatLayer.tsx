import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection, Position } from "geojson";

export type HeatPoint = { lat: number; lon: number; v: number };
import { colorAt, HEAT_SCALES, type HeatStops } from "@/lib/heat";
import { makeIdw } from "@/lib/idw";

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
  /** Obmedzenie plátna na výrez, keď `clip` siaha ďaleko za mapu (nemenná konštanta). */
  frame?: { south: number; west: number; north: number; east: number };
}) {
  const map = useMap();
  // Doterajšia plocha ostáva, kým nie je hotová nová (mapa pri obnovení dát neblikne).
  const shown = useRef<L.ImageOverlay | null>(null);
  useEffect(
    () => () => {
      shown.current?.remove();
      shown.current = null;
    },
    [map],
  );

  useEffect(() => {
    if (!points.length) {
      shown.current?.remove();
      shown.current = null;
      return;
    }
    let cancelled = false;
    const draw = async () => {
      if (!map.getPane("heat")) {
        // Pod hranicami okresov (overlayPane 400), nad podkladom.
        map.createPane("heat").style.zIndex = "350";
      }
      let bounds = L.geoJSON(clip).getBounds();
      if (frame)
        bounds = L.latLngBounds(
          [Math.max(bounds.getSouth(), frame.south), Math.max(bounds.getWest(), frame.west)],
          [Math.min(bounds.getNorth(), frame.north), Math.min(bounds.getEast(), frame.east)],
        );
      const crs = L.CRS.EPSG3857;
      const nw = crs.latLngToPoint(bounds.getNorthWest(), ZOOM);
      const se = crs.latLngToPoint(bounds.getSouthEast(), ZOOM);
      // Slovensko má 600 px; väčší výrez rovnaký počet pixelov na stupeň, aby bol rovnako ostrý
      const W = frame
        ? Math.max(600, Math.min(2400, Math.round((bounds.getEast() - bounds.getWest()) * 105)))
        : 600;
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
      const tracePath = (c: CanvasRenderingContext2D, features = clip.features) => {
        c.beginPath();
        const ring = (coords: Position[]) => {
          coords.forEach(([lon, lat], i) => {
            const [x, y] = px(lat!, lon!);
            if (i) c.lineTo(x, y);
            else c.moveTo(x, y);
          });
        };
        for (const f of features) {
          const g = f.geometry;
          if (g?.type === "Polygon") g.coordinates.forEach(ring);
          else if (g?.type === "MultiPolygon") g.coordinates.forEach((p) => p.forEach(ring));
        }
      };

      if (mode === "field") {
        const step = 3;
        // Pixely na km (podľa stredu územia) pre obmedzenie plochy okolo bodov.
        const cen = bounds.getCenter();
        const pxKm = Math.abs(px(cen.lat + 1 / 111, cen.lng)[1] - px(cen.lat, cen.lng)[1]);
        const maxPx = maxKm ? maxKm * pxKm : Infinity;
        const idw = makeIdw(pts, power);
        // Mimo územia sa nič nepočíta (pri okolí veľká časť plátna).
        const cols = Math.ceil(W / step);
        const maskCanvas = document.createElement("canvas");
        maskCanvas.width = cols;
        maskCanvas.height = Math.ceil(H / step);
        const mc = maskCanvas.getContext("2d")!;
        mc.scale(1 / step, 1 / step);
        for (const f of clip.features) {
          tracePath(mc, [f]);
          mc.fill("evenodd");
        }
        mc.lineWidth = step * 4;
        tracePath(mc);
        mc.stroke();
        const mask = mc.getImageData(0, 0, cols, maskCanvas.height).data;
        let slice = performance.now();
        for (let y = 0; y < H; y += step) {
          // Veľký výrez so stovkami staníc počítame po kúskoch, aby stránka nezamrzla.
          if (frame && performance.now() - slice > 20) {
            await new Promise((done) => setTimeout(done));
            if (cancelled) return;
            slice = performance.now();
          }
          for (let x = 0; x < W; x += step) {
            if (!mask[((y / step) * cols + x / step) * 4 + 3]) continue;
            const { value: val, near } = idw(x, y);
            // Ďaleko od hlásení plocha postupne mizne (žiadne údaje = žiadna farba).
            const dist = Math.sqrt(near);
            const fade =
              dist <= maxPx * 0.6 ? 1 : Math.max(0, 1 - (dist - maxPx * 0.6) / (maxPx * 0.4));
            if (fade <= 0) continue;
            if (minValue != null && val < minValue) continue;
            const a = Math.round(255 * fade);
            const [r, g, b] = colorAt(stops, val);
            for (let yy = 0; yy < step && y + yy < H; yy++)
              for (let xx = 0; xx < step && x + xx < W; xx++) {
                const i = ((y + yy) * W + x + xx) * 4;
                img.data[i] = r;
                img.data[i + 1] = g;
                img.data[i + 2] = b;
                img.data[i + 3] = a;
              }
          }
        }
        ctx.putImageData(img, 0, 0);
      } else {
        // Polomer v pixeloch z km (1° zemepisnej šírky ≈ 111 km).
        const c = bounds.getCenter();
        const r = Math.max(4, Math.abs(px(c.lat + radiusKm / 111, c.lng)[1] - px(c.lat, c.lng)[1]));
        const acc = document.createElement("canvas");
        acc.width = W;
        acc.height = H;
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
          img.data[i] = rr;
          img.data[i + 1] = gg;
          img.data[i + 2] = bb;
          img.data[i + 3] = Math.min(255, 70 + v * 200);
        }
        ctx.putImageData(img, 0, 0);
      }

      // Orezanie na územie krajiny.
      const clipCanvas = document.createElement("canvas");
      clipCanvas.width = W;
      clipCanvas.height = H;
      const cc = clipCanvas.getContext("2d")!;
      if (frame) {
        // Viac krajín vedľa seba: obrysy na seba presne nenadväzujú, škáry na hraniciach zakryje ťah.
        for (const f of clip.features) {
          tracePath(cc, [f]);
          cc.fill("evenodd");
        }
        cc.lineWidth = 6;
        cc.lineJoin = "round";
        tracePath(cc);
        cc.stroke();
        cc.globalCompositeOperation = "source-in";
      } else {
        tracePath(cc);
        cc.clip("evenodd");
      }
      cc.drawImage(canvas, 0, 0);

      const overlay = L.imageOverlay(clipCanvas.toDataURL(), bounds, {
        opacity,
        pane: "heat",
        interactive: false,
      }).addTo(map);
      shown.current?.remove();
      shown.current = overlay;
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [map, points, clip, stops, mode, opacity, radiusKm, maxKm, power, minValue, frame]);

  return null;
}

// Prepínače bez Leafletu (dajú sa vykresliť aj na serveri).
export { HeatModeToggle, HeatToggle } from "@/components/HeatToggle";
