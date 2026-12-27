import { finishMap } from "@/lib/export-view";
import { drawHeatLegend, getExportOptions, getHeatMode } from "@/lib/heat";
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
import type { StationReading } from "@/lib/station-types";
import type { DailyExtremes } from "@/lib/observations.functions";

const W = 1200;

/** Farba podľa teploty — zladená s farbami v tabuľke staníc. */
export function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

/** Zdieľateľná PNG grafika s aktuálnymi teplotami na staniciach. */
export async function renderTemperatureImage(
  stations: StationReading[],
  extremes: DailyExtremes | null,
  area: MapArea = "sk",
  /** stanice susedných krajín – len popisky na mape (súhrn ostáva za SR) */
  neighbors: StationReading[] = [],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Teplota vzduchu");

  const withCoords = stations.filter(
    (s) => typeof s.lat === "number" && typeof s.lon === "number" && Number.isFinite(s.temp),
  );
  const sorted = [...withCoords].sort((a, b) => b.temp - a.temp);
  const hottest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const time = new Date(stations[0]?.obsTime ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  const date = new Date().toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava" });

  drawTitle(
    ctx,
    area === "region" ? "Teplota na Slovensku a v okolí" : "Teplota vzduchu na Slovensku",
    `${withCoords.length} staníc · meranie ${time} · ${date}`,
    hottest ? tempColor(hottest.temp) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const heatOn = getHeatMode("temp");
  const project = await drawAreaHeatMap(
    ctx,
    geo,
    mapBox,
    area,
    heatOn
      ? {
          kind: "temp",
          points: [...withCoords, ...(area === "region" ? neighbors : [])]
            .filter((s) => typeof s.lat === "number" && typeof s.lon === "number")
            .map((s) => ({ lat: s.lat as number, lon: s.lon as number, v: s.temp })),
        }
      : null,
  );
  const opts = getExportOptions();

  // vykreslíme popisky bez prekrytia — najteplejšia a najchladnejšia stanica majú vždy prednosť,
  // aby sedeli s hodnotami v kartách pod mapou
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)].temp : 15;
  const rest = withCoords
    .filter((s) => s !== hottest && s !== coldest)
    .sort((a, b) => Math.abs(b.temp - median) - Math.abs(a.temp - median) || b.temp - a.temp);
  const priority = [hottest, coldest, ...rest, ...(area === "region" ? neighbors : [])].filter(
    Boolean,
  ) as StationReading[];
  const placed: Array<{ x: number; y: number }> = [];

  for (const s of !heatOn || opts.showValues ? priority : []) {
    const [px, py] = project(s.lon as number, s.lat as number);
    if (placed.some((p) => Math.abs(p.x - px) < 48 && Math.abs(p.y - py) < 20)) continue;
    placed.push({ x: px, y: py });

    const color = tempColor(s.temp);
    const label = `${s.temp.toFixed(1)}°`;
    ctx.font = "800 17px system-ui, -apple-system, Segoe UI, sans-serif";
    const tw = ctx.measureText(label).width;
    const bw = tw + 16;
    const bh = 25;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.fillStyle = "rgba(7,11,20,0.82)";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = "800 17px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 40;
  const cardW = (W - 96 - 16) / 2;
  const cardH = 74;

  if (opts.showTop && hottest) {
    drawStatCard(
      ctx,
      48,
      y,
      cardW,
      cardH,
      `Najteplejšie teraz · ${hottest.name}`,
      `${hottest.temp.toFixed(1)} °C`,
      tempColor(hottest.temp),
    );
  }
  if (opts.showTop && coldest && coldest !== hottest) {
    drawStatCard(
      ctx,
      48 + cardW + 16,
      y,
      cardW,
      cardH,
      `Najchladnejšie teraz · ${coldest.name}`,
      `${coldest.temp.toFixed(1)} °C`,
      tempColor(coldest.temp),
    );
  }

  const y2 = y + cardH + 16;
  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Bratislava",
    });

  if (opts.showTop && extremes?.max) {
    drawStatCard(
      ctx,
      48,
      y2,
      cardW,
      cardH,
      `Denné maximum · ${extremes.max.name} · ${fmtTime(extremes.max.time)}`,
      `${extremes.max.temp.toFixed(1)} °C`,
      tempColor(extremes.max.temp),
    );
  }
  if (opts.showTop && extremes?.min) {
    drawStatCard(
      ctx,
      48 + cardW + 16,
      y2,
      cardW,
      cardH,
      `Denné minimum · ${extremes.min.name} · ${fmtTime(extremes.min.time)}`,
      `${extremes.min.temp.toFixed(1)} °C`,
      tempColor(extremes.min.temp),
    );
  }

  if (heatOn)
    drawHeatLegend(
      ctx,
      "temp",
      48,
      opts.showTop ? y2 + cardH + 30 : y,
      W - 96,
      "°C",
      PALETTE.muted,
    );

  drawFooter(
    ctx,
    area === "region" ? "Dáta: SHMÚ, ČHMÚ, GeoSphere, IMGW, HungaroMet" : "Dáta: SHMÚ open data",
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function temperatureImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-teploty-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
