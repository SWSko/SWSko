import { finishMap } from "@/lib/export-view";
import type { CountryCode } from "@/lib/countries";
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { compassLabel } from "@/lib/storm-cells";
import { PRECIP_LEVELS } from "@/lib/precip-field";
import type { OkresPrecip, PrecipCell } from "@/lib/precip-cells";

const W = 1200;
const ACCENT = "#38bdf8";

export type PrecipImageInput = {
  cells: PrecipCell[];
  okresy: OkresPrecip[];
  frameTime: number;
  country?: CountryCode;
};

/** Krajinové nastavenie grafiky zrážok (mapa, texty, zdroj). */
export const PRECIP_COUNTRY: Record<
  CountryCode,
  { geo: string; over: string; tz: string; source: string; slug: string }
> = {
  SK: {
    geo: "/data/sk-districts.geojson",
    over: "nad Slovenskom",
    tz: "Europe/Bratislava",
    source: "Dáta: RainViewer",
    slug: "zrazky",
  },
  CZ: {
    geo: "/data/cz-districts.geojson",
    over: "nad Českom",
    tz: "Europe/Prague",
    source: "Dáta: RainViewer · ČHMÚ",
    slug: "cz-zrazky",
  },
  AT: {
    geo: "/data/at-districts.geojson",
    over: "nad Rakúskom",
    tz: "Europe/Vienna",
    source: "Dáta: RainViewer · GeoSphere Austria",
    slug: "at-zrazky",
  },
  PL: {
    geo: "/data/pl-districts.geojson",
    over: "nad Poľskom",
    tz: "Europe/Warsaw",
    source: "Dáta: RainViewer · OPERA",
    slug: "pl-zrazky",
  },
  HU: {
    geo: "/data/hu-districts.geojson",
    over: "nad Maďarskom",
    tz: "Europe/Budapest",
    source: "Dáta: RainViewer · OPERA",
    slug: "hu-zrazky",
  },
};

/** Zdieľateľná PNG grafika s oblasťami zrážok nad Slovenskom. */
export async function renderPrecipImage({
  cells,
  okresy,
  frameTime,
  country = "SK",
}: PrecipImageInput): Promise<ReportImageResult> {
  const conf = PRECIP_COUNTRY[country];
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch(conf.geo).then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  const time = new Date(frameTime).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: conf.tz,
  });

  drawHeader(ctx, logo, `Zrážky ${conf.over}`);
  drawTitle(
    ctx,
    cells.length ? "Kde práve prší" : "Bez zrážok",
    `Radarový snímok o ${time} · ${okresy.length} zasiahnutých okresov`,
    ACCENT,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  // presné radarové body (nie obal celej oblasti)
  const drawPoints = (
    points: [number, number][],
    deg: { lat: number; lon: number },
    color: string,
    alpha: number,
  ) => {
    if (!points.length) return;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    for (const [lat, lon] of points) {
      const [x0, y0] = project(lon - deg.lon / 2, lat + deg.lat / 2);
      const [x1, y1] = project(lon + deg.lon / 2, lat - deg.lat / 2);
      const w = Math.max(1.2, x1 - x0);
      const h = Math.max(1.2, y1 - y0);
      ctx.fillRect(x0, y0, w, h);
    }
    ctx.globalAlpha = 1;
  };

  for (const cell of cells) {
    // základ vždy modrou (bežný dážď) — červená len tam, kde je skutočne silné echo
    drawPoints(cell.points, cell.cellDeg, PRECIP_LEVELS[1].color, 0.55);
    drawPoints(cell.corePoints, cell.cellDeg, PRECIP_LEVELS[2].color, 0.8);
  }

  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 18;
  drawChip(
    ctx,
    48,
    y,
    cells.length
      ? `${okresy.length} ${okresy.length === 1 ? "okres so zrážkami" : "okresov so zrážkami"}`
      : `Bez zrážok ${conf.over}`,
    ACCENT,
  );
  y += 92;

  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  if (cells.length) {
    for (const cell of cells.slice(0, 4)) {
      ctx.fillStyle = PRECIP_LEVELS[cell.maxLevel].color;
      ctx.beginPath();
      ctx.arc(56, y - 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      const dir =
        cell.bearing != null ? `postupuje na ${compassLabel(cell.bearing)}` : "smer neurčený";
      ctx.fillText(`${cell.label} · ${PRECIP_LEVELS[cell.maxLevel].label} · ${dir}`, 76, y);
      y += 34;
    }
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Radar momentálne ${conf.over} nezaznamenáva zrážky.`, 48, y);
  }

  drawFooter(ctx, conf.source);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function precipImageFilename(country: CountryCode = "SK"): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-${PRECIP_COUNTRY[country].slug}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
