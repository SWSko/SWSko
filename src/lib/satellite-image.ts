import logoAsset from "@/assets/logo.png.asset.json";
import type { FeatureCollection } from "geojson";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  polygonsOf,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";
import type { SatelliteLayerId } from "@/lib/satellite";
import { SATELLITE_SWATCHES } from "@/components/SatelliteLegend";
import { COUNTRY_LABELS, SMALL_MIN_ZOOM } from "@/lib/satellite-countries";

const W = 1200;
const ACCENT = "#38bdf8";

type Box = { south: number; west: number; north: number; east: number };

const mercX = (lon: number) => (lon + 180) / 360;
const mercY = (lat: number) => {
  const c = Math.max(-85, Math.min(85, lat));
  return (1 - Math.log(Math.tan(Math.PI / 4 + (c * Math.PI) / 360)) / Math.PI) / 2;
};

/** Názov súboru pre stiahnutú družicovú grafiku. */
export function satelliteImageFilename(country: string, time: number): string {
  const d = new Date(time);
  const p = (n: number) => String(n).padStart(2, "0");
  const cc = country === "SK" ? "" : `-${country.toLowerCase()}`;
  return `sws-druzica${cc}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}

/**
 * Zdieľateľná grafika práve zobrazenej družicovej snímky:
 * snímka Meteosat, hranice okresov, názvy miest, čas a typ snímky.
 */
export async function renderSatelliteImage(input: {
  imageUrl: string;
  time: number;
  /** Rozsah stiahnutej snímky (mercator). */
  bounds: Box;
  /** Výrez krajiny, ktorý má grafika ukázať. */
  view: Box;
  countryName: string;
  layerLabel: string;
  layerId: SatelliteLayerId;
  /** nočná verzia (mikrofyzika) */
  night: boolean;
  districts: FeatureCollection | null;
}): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, sat] = await Promise.all([loadImage(logoAsset.url), loadImage(input.imageUrl)]);
  if (!sat) throw new Error("Družicovú snímku sa nepodarilo načítať.");

  const when = new Date(input.time).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawHeader(ctx, logo, "Družica");
  drawTitle(
    ctx,
    `Družica — ${input.countryName}`,
    `Meteosat · ${input.layerLabel} · ${when}`,
    ACCENT,
  );

  const box = { x: 48, y: 196, w: W - 96, h: 700 };
  const v = input.view;
  const wx0 = mercX(v.west);
  const wx1 = mercX(v.east);
  const wy0 = mercY(v.north);
  const wy1 = mercY(v.south);
  // „contain“ – celé územie krajiny sa zmestí, okraje doplní zvyšok snímky
  const scale = Math.min(box.w / Math.max(1e-6, wx1 - wx0), box.h / Math.max(1e-6, wy1 - wy0));
  const originX = ((wx0 + wx1) / 2) * scale - box.w / 2;
  const originY = ((wy0 + wy1) / 2) * scale - box.h / 2;
  const project = (lon: number, lat: number): [number, number] => [
    box.x + mercX(lon) * scale - originX,
    box.y + mercY(lat) * scale - originY,
  ];

  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.clip();
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(box.x, box.y, box.w, box.h);

  const [x0, y0] = project(input.bounds.west, input.bounds.north);
  const [x1, y1] = project(input.bounds.east, input.bounds.south);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sat, x0, y0, x1 - x0, y1 - y0);

  // jemne zvýraznená hranica krajiny (obrys, prípadne okresy)
  if (input.districts) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    for (const f of input.districts.features) {
      const g = f.geometry;
      const lines = g.type === "MultiLineString" ? g.coordinates : polygonsOf(f);
      for (const line of lines) {
        ctx.beginPath();
        line.forEach(([lon, lat], i) => {
          const [x, y] = project(lon!, lat!);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    }
  }

  // hranice štátov a slabé názvy štátov – bez miest, dôležitá je oblačnosť (ako na mape)
  const borders = await fetch("/data/europe-borders.geojson?v=2")
    .then((r) => (r.ok ? (r.json() as Promise<FeatureCollection>) : null))
    .catch(() => null);
  if (borders) {
    const { bordersWithout } = await import("@/lib/geo-outline");
    const shown = bordersWithout(borders, input.districts);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.4;
    for (const f of shown.features) {
      const g = f.geometry;
      const lines = g.coordinates;
      for (const line of lines) {
        ctx.beginPath();
        line.forEach(([lon, lat], i) => {
          const [x, y] = project(lon!, lat!);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    }
  }
  const zoom = Math.log2(scale / 256);
  ctx.font = "500 14px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if ("letterSpacing" in ctx)
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "1.2px";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 4;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  for (const [name, lat, lon, small] of COUNTRY_LABELS) {
    if (small && zoom < SMALL_MIN_ZOOM) continue;
    const [x, y] = project(lon, lat);
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) continue;
    ctx.fillText(name.toUpperCase(), x, y);
  }
  ctx.shadowBlur = 0;
  if ("letterSpacing" in ctx)
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  ctx.restore();

  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  drawChip(ctx, 48, box.y + box.h + 18, `${input.layerLabel} · ${when}`, ACCENT);
  drawLegend(ctx, 48, box.y + box.h + 84, W - 96, input.layerId, input.night);
  drawFooter(ctx, "© EUMETSAT");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { blob, dataUrl: canvas.toDataURL("image/png") };
}

/** Legenda zvolenej vrstvy – rovnaká ako pod mapou na stránke. */
function drawLegend(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  layer: SatelliteLayerId,
  night: boolean,
) {
  ctx.save();
  ctx.textBaseline = "middle";
  if (layer === "ir") {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#000000");
    ctx.font = "600 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("Teplota vrcholu oblakov / povrchu (°C)", x, y + 10);
    ctx.fillStyle = g;
    roundRect(ctx, x, y + 28, w, 18, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = "500 16px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = "#94a3b8";
    for (const t of [-80, -60, -30, 0, 30]) {
      const tx = x + ((t + 80) / 110) * w;
      ctx.textAlign = t === -80 ? "left" : t === 30 ? "right" : "center";
      ctx.fillText(String(t), tx, y + 62);
    }
    ctx.textAlign = "left";
    ctx.fillText("biela = vysoké, studené oblaky (búrky) · čierna = teplý povrch", x, y + 88);
    ctx.restore();
    return;
  }
  const groups = SATELLITE_SWATCHES[layer].filter(
    (_g, i) => layer !== "microphysics" || i === (night ? 1 : 0),
  );
  let cy = y + 10;
  for (const g of groups) {
    ctx.font = "700 17px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    const titleW = ctx.measureText(g.title).width + 18;
    ctx.fillText(g.title, x, cy);
    let cx = x + titleW;
    ctx.font = "500 16px system-ui, -apple-system, Segoe UI, sans-serif";
    for (const item of g.items) {
      const iw = 22 + ctx.measureText(item.label).width + 20;
      if (cx + iw > x + w) {
        cx = x + titleW;
        cy += 28;
      }
      roundRect(ctx, cx, cy - 8, 16, 16, 4);
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(item.label, cx + 22, cy);
      cx += iw;
    }
    cy += 32;
  }
  ctx.restore();
}
