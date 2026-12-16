import { finishMap } from "@/lib/export-view";
import {
  drawHeatLegend,
  drawHeatOverlay,
  drawValueLabels,
  getExportOptions,
  getHeatMode,
} from "@/lib/heat";
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  IMG_W,
  IMG_H,
  PALETTE,
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawStatCard,
  drawTitle,
  loadImage,
  type ReportImageResult,
} from "@/lib/report-image";
import { tempColor } from "@/lib/temperature-image";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import type { StationReading } from "@/lib/station-types";
import type { Report } from "@/lib/reports.functions";

export type ImgCountry = "CZ" | "AT" | "PL" | "HU";

const CONF: Record<
  ImgCountry,
  { name: string; inCountry: string; geo: string; tz: string; source: string }
> = {
  CZ: {
    name: "Česko",
    inCountry: "v Česku",
    geo: "/data/cz-districts.geojson",
    tz: "Europe/Prague",
    source: "Dáta: ČHMÚ open data",
  },
  AT: {
    name: "Rakúsko",
    inCountry: "v Rakúsku",
    geo: "/data/at-districts.geojson",
    tz: "Europe/Vienna",
    source: "Dáta: GeoSphere Austria",
  },
  PL: {
    name: "Poľsko",
    inCountry: "v Poľsku",
    geo: "/data/pl-districts.geojson",
    tz: "Europe/Warsaw",
    source: "Dáta: IMGW-PIB",
  },
  HU: {
    name: "Maďarsko",
    inCountry: "v Maďarsku",
    geo: "/data/hu-districts.geojson",
    tz: "Europe/Budapest",
    source: "Dáta: HungaroMet",
  },
};

async function assets(country: ImgCountry) {
  const conf = CONF[country];
  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch(conf.geo).then((r) => r.json() as Promise<FeatureCollection>),
  ]);
  return { conf, logo, geo };
}

async function finish(canvas: HTMLCanvasElement): Promise<ReportImageResult> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function countryImageFilename(country: ImgCountry, kind: string): string {
  return `sws-${country.toLowerCase()}-${kind}-${stamp()}.png`;
}

/** Mapa aktuálnych teplôt pre Česko/Rakúsko (1200 × 1200). */
export async function renderCountryTemperatureImage(
  country: ImgCountry,
  stations: StationReading[],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { conf, logo, geo } = await assets(country);

  drawHeader(ctx, logo, `Teplota vzduchu — ${conf.name}`);

  const withCoords = stations.filter(
    (s) => typeof s.lat === "number" && typeof s.lon === "number" && Number.isFinite(s.temp),
  );
  const sorted = [...withCoords].sort((a, b) => b.temp - a.temp);
  const hottest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const time = new Date(stations[0]?.obsTime ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: conf.tz,
  });
  const date = new Date().toLocaleDateString("sk-SK", { timeZone: conf.tz });

  drawTitle(
    ctx,
    `Teplota vzduchu ${conf.inCountry}`,
    `${withCoords.length} staníc · meranie ${time} · ${date}`,
    hottest ? tempColor(hottest.temp) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: IMG_W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  const heatOn = getHeatMode("temp");
  const opts = getExportOptions();
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      withCoords.map((s) => ({ lat: s.lat as number, lon: s.lon as number, v: s.temp })),
      "temp",
    );

  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)]!.temp : 15;
  const rest = withCoords
    .filter((s) => s !== hottest && s !== coldest)
    .sort((a, b) => Math.abs(b.temp - median) - Math.abs(a.temp - median) || b.temp - a.temp);
  const priority = [hottest, coldest, ...rest].filter(Boolean) as StationReading[];
  const placed: Array<{ x: number; y: number }> = [];

  for (const s of !heatOn || opts.showValues ? priority : []) {
    const [px, py] = project(s.lon as number, s.lat as number);
    if (placed.some((p) => Math.abs(p.x - px) < 48 && Math.abs(p.y - py) < 20)) continue;
    placed.push({ x: px, y: py });

    const color = tempColor(s.temp);
    const label = `${s.temp.toFixed(1)}°`;
    ctx.font = "800 17px system-ui, -apple-system, Segoe UI, sans-serif";
    const bw = ctx.measureText(label).width + 16;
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
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 40;
  const cardW = (IMG_W - 96 - 16) / 2;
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

  if (heatOn)
    drawHeatLegend(
      ctx,
      "temp",
      48,
      opts.showTop ? y + cardH + 30 : y,
      IMG_W - 96,
      "°C",
      PALETTE.muted,
    );

  drawFooter(ctx, conf.source);
  return finish(canvas);
}

export type CountryGust = { name: string; lat: number; lon: number; gust: number };

/** Mapa nárazov vetra pre Česko/Rakúsko (1200 × 1200). */
export async function renderCountryWindImage(
  country: ImgCountry,
  gusts: CountryGust[],
  /** Všetky stanice pre plochu (heat mapu); popisky ostávajú len pre silné nárazy. */
  allGusts?: CountryGust[],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { conf, logo, geo } = await assets(country);

  drawHeader(ctx, logo, `Nárazy vetra — ${conf.name}`);

  const heatOn = getHeatMode("wind");
  const opts = getExportOptions();
  // V režime plochy hlavička aj karty zo všetkých staníc.
  const sorted = [...(heatOn && allGusts?.length ? allGusts : gusts)].sort(
    (a, b) => b.gust - a.gust,
  );
  const strongest = sorted[0];
  const level = strongest ? windLevel(strongest.gust) : "none";
  const accent = level === "none" ? PALETTE.accent : WIND_LEVEL_COLOR[level];

  drawTitle(
    ctx,
    gusts.length ? "Silný vietor" : heatOn ? "Nárazy vetra" : "Bez silného vetra",
    strongest
      ? `Najsilnejší náraz ${toKmh(strongest.gust)} km/h · ${strongest.name}`
      : `Aktuálne bez výrazných nárazov ${conf.inCountry}`,
    accent,
  );

  const mapBox = { x: 48, y: 196, w: IMG_W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      (allGusts ?? gusts).map((g) => ({ lat: g.lat, lon: g.lon, v: toKmh(g.gust) })),
      "wind",
    );

  if (heatOn && opts.showValues) {
    drawValueLabels(
      ctx,
      project,
      (allGusts ?? gusts).map((g) => ({
        lat: g.lat,
        lon: g.lon,
        v: toKmh(g.gust),
        text: String(toKmh(g.gust)),
      })),
      "wind",
    );
  }
  for (const g of heatOn ? [] : sorted) {
    const lvl = windLevel(g.gust);
    if (lvl === "none") continue;
    const color = WIND_LEVEL_COLOR[lvl];
    const [px, py] = project(g.lon, g.lat);
    const r = 9 + Math.min(16, (g.gust - 12) * 1.2);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = `${color}55`;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 40;
  const cardW = (IMG_W - 96 - 16) / 2;
  const cardH = 74;
  (opts.showTop ? sorted.slice(0, heatOn ? 4 : 4) : []).forEach((g, i) => {
    const lvl = windLevel(g.gust);
    drawStatCard(
      ctx,
      48 + (i % 2) * (cardW + 16),
      y + Math.floor(i / 2) * (cardH + 14),
      cardW,
      cardH,
      g.name,
      `${toKmh(g.gust)} km/h`,
      lvl === "none" ? PALETTE.accent : WIND_LEVEL_COLOR[lvl],
    );
  });

  if (heatOn)
    drawHeatLegend(
      ctx,
      "wind",
      48,
      opts.showTop ? y + 2 * (cardH + 14) + 16 : y,
      IMG_W - 96,
      "km/h",
      PALETTE.muted,
    );

  drawFooter(ctx, conf.source);
  return finish(canvas);
}

/** Mapa aktuálnych hlásení pre Česko/Rakúsko (1200 × 1200). */
export async function renderCountryReportsImage(
  country: ImgCountry,
  reports: Report[],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { conf, logo, geo } = await assets(country);

  drawHeader(ctx, logo, `Aktuálne hlásenia — ${conf.name}`);
  drawTitle(
    ctx,
    reports.length ? "Hlásenia počasia" : "Bez hlásení",
    reports.length
      ? `${reports.length} aktívnych hlásení ${conf.inCountry}`
      : `Aktuálne nemáme žiadne hlásenia ${conf.inCountry}`,
    PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: IMG_W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  const heatOn = getHeatMode("reports");
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      reports
        .filter((r) => r.lat != null && r.lon != null)
        .map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), v: 1 })),
      "reports",
      "density",
    );

  for (const r of heatOn ? [] : reports) {
    if (r.lat == null || r.lon == null) continue;
    const s = styleForJav(r.typ_javu);
    const [px, py] = project(r.lon, r.lat);
    ctx.save();
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = `${s.color}66`;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 40;
  const cardW = (IMG_W - 96 - 16) / 2;
  const cardH = 74;
  reports.slice(0, 4).forEach((r, i) => {
    const s = styleForJav(r.typ_javu);
    drawStatCard(
      ctx,
      48 + (i % 2) * (cardW + 16),
      y + Math.floor(i / 2) * (cardH + 14),
      cardW,
      cardH,
      `${r.lokalita}${r.okres ? ` · ${r.okres}` : ""}`,
      `${s.emoji} ${r.typ_javu}`,
      s.color,
    );
  });

  drawFooter(ctx, conf.source);
  return finish(canvas);
}

export { IMG_H };
