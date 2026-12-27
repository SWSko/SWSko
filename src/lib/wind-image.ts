import { finishMap } from "@/lib/export-view";
import { drawHeatLegend, drawValueLabels, getExportOptions, getHeatMode } from "@/lib/heat";
import type { FeatureCollection } from "geojson";
import { drawAreaHeatMap } from "@/lib/area-map-image";
import type { MapArea } from "@/lib/map-area";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawFooter,
  drawHeader,
  drawStatCard,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import type { WindGust } from "@/lib/wind.functions";

const W = 1200;

/** Zdieľateľná PNG grafika s nameranými nárazmi vetra. */
export async function renderWindImage(
  gusts: WindGust[],
  /** Všetky stanice (živé merania) pre plochu; popisky ostávajú zo `gusts`. */
  all?: { lat: number; lon: number; gust: number; name?: string; measuredAt?: string }[],
  area: MapArea = "sk",
): Promise<ReportImageResult> {
  const heatOn = getHeatMode("wind");
  const opts = getExportOptions();
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Namerané nárazy vetra");

  // V režime plochy hlavička ukazuje najsilnejší náraz zo všetkých staníc.
  const strongest = [...(heatOn && all?.length ? all : gusts)].sort((a, b) => b.gust - a.gust)[0];
  const strongestLevel = strongest ? windLevel(strongest.gust) : "none";
  const strongestColor =
    strongestLevel === "none" ? PALETTE.accent : WIND_LEVEL_COLOR[strongestLevel];
  drawTitle(
    ctx,
    gusts.length ? "Silný vietor" : heatOn ? "Nárazy vetra" : "Bez silného vetra",
    strongest
      ? `Najsilnejší náraz ${toKmh(strongest.gust)} km/h · ${strongest.name ?? ""}`
      : "Za poslednú hodinu bez výrazných nárazov",
    strongestColor,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 620 };
  const project = await drawAreaHeatMap(
    ctx,
    geo,
    mapBox,
    area,
    heatOn
      ? {
          kind: "wind",
          points: (all ?? gusts).map((g) => ({ lat: g.lat, lon: g.lon, v: toKmh(g.gust) })),
        }
      : null,
  );

  if (heatOn && opts.showValues) {
    drawValueLabels(
      ctx,
      project,
      (all ?? gusts).map((g) => ({
        lat: g.lat,
        lon: g.lon,
        v: toKmh(g.gust),
        text: String(toKmh(g.gust)),
      })),
      "wind",
    );
  }
  for (const g of heatOn ? [] : gusts) {
    const level = windLevel(g.gust);
    if (level === "none") continue;
    const color = WIND_LEVEL_COLOR[level];
    const [px, py] = project(g.lon, g.lat);
    const r = 10 + Math.min(18, (g.gust - 12) * 1.4);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = "700 16px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(toKmh(g.gust)), px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 42;
  let legendY = mapBox.y + mapBox.h + 30;
  if (opts.showTop || !heatOn) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(
      heatOn
        ? "Top 5 staníc s najsilnejším nárazom"
        : gusts.length
          ? `${gusts.length} staníc s nárazmi nad 54 km/h za poslednú hodinu`
          : "Za poslednú hodinu bez výrazných nárazov vetra",
      48,
      y,
    );
    y += 26;

    // V režime plochy top 5 zo všetkých staníc, aj keď nedosahujú hranicu silného vetra.
    const source = heatOn && all?.length ? all : gusts;
    const sorted = [...source].sort((a, b) => b.gust - a.gust).slice(0, heatOn ? 5 : 6);
    const cardW = 352;
    const cardH = 60;
    const gap = 16;
    let cx = 48;
    for (const [i, g] of sorted.entries()) {
      if (cx + cardW > W - 48 && i > 0) {
        cx = 48;
        y += cardH + gap;
      }
      const level = windLevel(g.gust);
      const color = level === "none" ? PALETTE.muted : WIND_LEVEL_COLOR[level];
      const time = new Date(g.measuredAt ?? "");
      const stamp = Number.isNaN(time.getTime())
        ? ""
        : ` · ${time.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })}`;
      drawStatCard(ctx, cx, y, cardW, cardH, g.name ?? "", `${toKmh(g.gust)} km/h${stamp}`, color);
      cx += cardW + gap;
    }
    legendY = y + cardH + 34;
  }

  if (heatOn) {
    drawHeatLegend(ctx, "wind", 48, legendY, W - 96, "km/h", PALETTE.muted);
  }

  drawFooter(
    ctx,
    area === "region" ? "Dáta: SHMÚ, ČHMÚ, GeoSphere, HungaroMet" : "Dáta: SHMÚ open data",
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function windImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-vietor-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
