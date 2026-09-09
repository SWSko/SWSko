import type { Feature, FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  polygonsOf,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { EURO_BOUNDS, mercY } from "@/lib/euro-radar-bounds";

const W = 1200;
const ACCENT = "#38bdf8";
const STORM = "#f59e0b";

export type EuroStrike = { lat: number; lon: number; time: number };

type Box = { x: number; y: number; w: number; h: number };

/** Pevná Mercatorova projekcia výrezu strednej Európy do obdĺžnika na plátne. */
function projector(box: Box) {
  const west = EURO_BOUNDS.west;
  const east = EURO_BOUNDS.east;
  const top = mercY(EURO_BOUNDS.north);
  const bottom = mercY(EURO_BOUNDS.south);
  return (lon: number, lat: number): [number, number] => [
    box.x + ((lon - west) / (east - west)) * box.w,
    box.y + ((top - mercY(lat)) / (top - bottom)) * box.h,
  ];
}

function paths(
  ctx: CanvasRenderingContext2D,
  features: Feature[],
  project: (lon: number, lat: number) => [number, number],
) {
  for (const f of features) {
    ctx.beginPath();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [px, py] = project(lon as number, lat as number);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function euroRadarFilename(): string {
  return `sws-radar-europa-${stamp()}.png`;
}

async function finish(canvas: HTMLCanvasElement): Promise<ReportImageResult> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

/** Mozaika radaru strednej Európy v jednotnej grafike SWS (1200 × 1200). */
export async function renderEuroRadarImage(options: {
  time?: string;
  strikes?: EuroStrike[];
} = {}): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/eu-countries.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  const src = options.time
    ? `/api/public/radar/euro/image?f=${encodeURIComponent(options.time)}`
    : "/api/public/radar/euro/image";
  let overlay: HTMLImageElement | null = null;
  try {
    overlay = await loadImage(src);
  } catch {
    overlay = null;
  }

  const time = new Date(options.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

  drawHeader(ctx, logo, "Radar zrážok — stredná Európa");
  drawTitle(ctx, "Radarová mozaika", `Snímok o ${time}`, ACCENT);

  const box: Box = { x: 48, y: 196, w: W - 96, h: 700 };
  const project = projector(box);

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  // podklad: pevnina tmavá, hranice jemné
  ctx.fillStyle = "#0b1424";
  ctx.strokeStyle = "rgba(148,180,220,0.35)";
  ctx.lineWidth = 1.2;
  paths(ctx, geo.features, project);

  if (overlay) {
    ctx.globalAlpha = 0.9;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(overlay, box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;
  }

  // hranice štátov nad dátami – jemne zvýraznené
  ctx.fillStyle = "rgba(0,0,0,0)";
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 3;
  paths(ctx, geo.features, project);
  ctx.shadowBlur = 0;

  for (const s of options.strikes ?? []) {
    const [x, y] = project(s.lon, s.lat);
    if (x < box.x || y < box.y || x > box.x + box.w || y > box.y + box.h) continue;
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = STORM;
    ctx.fill();
  }
  ctx.restore();

  const y = box.y + box.h + 18;
  const strikes = options.strikes?.length ?? 0;
  drawChip(ctx, 48, y, strikes ? `Radar · ${time} · ${strikes} výbojov` : `Radar · ${time}`, ACCENT);
  drawDbzScale(ctx, 48, y + 76, W - 96);

  drawFooter(ctx, "Dáta: SHMÚ · ČHMÚ · GeoSphere Austria · DWD");
  return finish(canvas);
}
