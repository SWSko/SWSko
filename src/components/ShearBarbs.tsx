import { logError } from "@/lib/log-error";
import { useEffect, useState } from "react";
import { useMap } from "react-leaflet";
import type { LatLngBoundsLiteral } from "leaflet";

/** Mriežka vektorov z PNG: R, G = 128 + 2 × zložka (m/s, východ / sever), A = 0 bez dát. */
type VectorGrid = { w: number; h: number; px: Uint8ClampedArray };

const KT = 1.943844;
/** odstup barbov na obrazovke (px) – hustota sa mení s priblížením */
const SPACING = 46;

function loadGrid(url: string): Promise<VectorGrid> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return reject(new Error("canvas"));
      ctx.drawImage(img, 0, 0);
      resolve({ w: c.width, h: c.height, px: ctx.getImageData(0, 0, c.width, c.height).data });
    };
    img.onerror = () => reject(new Error("vektory"));
    img.src = url;
  });
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const invMercY = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;

/**
 * Jeden barb: palica smeruje tam, odkiaľ „vietor“ (vektor) prichádza, pierka vpravo
 * (severná pologuľa). Trojuholník 50 kt, dlhé pierko 10 kt, krátke 5 kt.
 */
function drawBarb(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, v: number) {
  const kt = Math.hypot(u, v) * KT;
  const r = Math.round(kt / 5) * 5;
  if (r < 5) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  const s = Math.hypot(u, v);
  const dx = -u / s;
  const dy = v / s; // obrazovka má y nadol
  const nx = -dy;
  const ny = dx;
  const L = 24;
  const tipX = x + dx * L;
  const tipY = y + dy * L;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tipX, tipY);
  let rest = r;
  let pos = 0;
  const at = (d: number) => [tipX - dx * d, tipY - dy * d] as const;
  while (rest >= 50) {
    const [ax, ay] = at(pos);
    const [bx, by] = at(pos + 6);
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + nx * 10, ay + ny * 10);
    ctx.lineTo(bx, by);
    ctx.closePath();
    pos += 8;
    rest -= 50;
  }
  while (rest >= 10) {
    const [ax, ay] = at(pos);
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + nx * 10 + dx * 4, ay + ny * 10 + dy * 4);
    pos += 4;
    rest -= 10;
  }
  if (rest >= 5) {
    const [ax, ay] = at(pos === 0 ? 4 : pos);
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + nx * 5 + dx * 2, ay + ny * 5 + dy * 2);
  }
  ctx.stroke();
  if (r >= 50) ctx.fill();
}

/**
 * Obyčajná šípka: ukazuje smer, kam vietor fúka; dĺžka mierne rastie s rýchlosťou.
 * Pre verejné mapy, kde meteorologické značky s pierkami nie sú zrozumiteľné.
 */
function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, v: number) {
  const s = Math.hypot(u, v);
  if (s * KT < 2.5) {
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  const dx = u / s;
  const dy = -v / s; // obrazovka má y nadol
  const L = 14 + (Math.min(s * KT, 40) / 40) * 14;
  const head = 7;
  const tipX = x + (dx * L) / 2;
  const tipY = y + (dy * L) / 2;
  ctx.beginPath();
  ctx.moveTo(x - (dx * L) / 2, y - (dy * L) / 2);
  ctx.lineTo(tipX, tipY);
  ctx.moveTo(tipX - dx * head - dy * head * 0.6, tipY - dy * head + dx * head * 0.6);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - dx * head + dy * head * 0.6, tipY - dy * head - dx * head * 0.6);
  ctx.stroke();
}

/** Barby strihu nad mapou; hustota podľa priblíženia (~SPACING px), mriežka ~7 km. */
export default function ShearBarbs({
  url,
  bounds,
  symbol = "barb",
}: {
  url: string;
  bounds: LatLngBoundsLiteral;
  /** "arrow" = obyčajné šípky v smere prúdenia (verejné mapy) */
  symbol?: "barb" | "arrow";
}) {
  const map = useMap();
  const [grid, setGrid] = useState<VectorGrid | null>(null);

  useEffect(() => {
    let alive = true;
    setGrid(null);
    loadGrid(url)
      .then((g) => alive && setGrid(g))
      .catch(logError("ShearBarbs"));
    return () => {
      alive = false;
    };
  }, [url]);

  useEffect(() => {
    if (!grid) return;
    const container = map.getContainer();
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:460";
    container.appendChild(canvas);
    const [[south, west], [north, east]] = bounds;
    const yN = mercY(north);
    const yS = mercY(south);

    const draw = () => {
      const size = map.getSize();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size.x * dpr;
      canvas.height = size.y * dpr;
      canvas.style.width = `${size.x}px`;
      canvas.style.height = `${size.y}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const lonAt = (i: number) => west + ((i + 0.5) / grid.w) * (east - west);
      const latAt = (j: number) => invMercY(yN - ((j + 0.5) / grid.h) * (yN - yS));
      const a = map.latLngToContainerPoint([latAt(0), lonAt(0)]);
      const b = map.latLngToContainerPoint([latAt(0), lonAt(1)]);
      const step = Math.max(1, Math.ceil(SPACING / Math.max(0.01, Math.abs(b.x - a.x))));
      const view = map.getBounds().pad(0.05);
      const pts: Array<[number, number, number, number]> = [];
      for (let j = Math.floor(step / 2); j < grid.h; j += step) {
        const lat = latAt(j);
        if (lat < view.getSouth() || lat > view.getNorth()) continue;
        for (let i = Math.floor(step / 2); i < grid.w; i += step) {
          const lon = lonAt(i);
          if (lon < view.getWest() || lon > view.getEast()) continue;
          const k = (j * grid.w + i) * 4;
          if (grid.px[k + 3]! < 128) continue;
          const p = map.latLngToContainerPoint([lat, lon]);
          pts.push([p.x, p.y, (grid.px[k]! - 128) / 2, (grid.px[k + 1]! - 128) / 2]);
        }
      }
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // tmavý lem, potom biela čiara – čitateľné na svetlých aj tmavých farbách
      for (const [w, color] of [
        [3.2, "rgba(10,14,28,0.85)"],
        [1.4, "#ffffff"],
      ] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        for (const [x, y, u, v] of pts)
          (symbol === "arrow" ? drawArrow : drawBarb)(ctx, x, y, u, v);
      }
    };
    const clear = () => canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    draw();
    map.on("move zoomend resize viewreset", draw);
    map.on("zoomstart", clear);
    return () => {
      map.off("move zoomend resize viewreset", draw);
      map.off("zoomstart", clear);
      canvas.remove();
    };
  }, [map, grid, bounds, symbol]);

  return null;
}
