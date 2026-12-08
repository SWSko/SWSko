import { finishMap } from "@/lib/export-view";
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import { snowColor } from "@/lib/snow";
import {
  districtSnow,
  drawSnowCard,
  drawSnowScale,
  normalizeName,
  snowPlace,
  snowHeatPoints,
  snowImageDataLine,
  snowImageEmptyText,
  snowImageSubtitle,
  snowImageTopLabel,
  withDistricts,
  type SnowImagePoint,
  type SnowImageSource,
} from "@/lib/snow-image-common";

const W = 1200;

const hm = (iso: string) =>
  new Date(iso).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });

/**
 * Prehľadný výber hlásení: od najvyššieho, ďalšie sa zobrazí len ak je dosť ďaleko
 * od už vykreslených — pokrytie ostáva celoplošné a popisky sa neprekrývajú.
 */
function declutter(
  points: Array<SnowImagePoint & { px: number; py: number }>,
  minDist: number,
): Array<SnowImagePoint & { px: number; py: number }> {
  const kept: Array<SnowImagePoint & { px: number; py: number }> = [];
  for (const p of points) {
    if (!kept.some((k) => Math.hypot(k.px - p.px, k.py - p.py) < minDist)) kept.push(p);
  }
  return kept;
}

/**
 * PNG grafika (1200 × 1200) s výškou snehovej pokrývky — rovnaký tmavý vizuálny
 * jazyk ako ostatné mapy: okresy podľa najvyššej hodnoty, body s výškou,
 * stupnica a TOP 5. Zdroj je buď hlásenie ľudí, alebo meranie stanice SHMÚ.
 */
export async function renderSnowImage(
  points: SnowImagePoint[],
  source: SnowImageSource = "people",
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Snehová pokrývka");

  // Stanice SHMÚ nemajú okres — doplníme ho zo skutočných hraníc okresov.
  const pts = withDistricts(points, geo);
  const sorted = [...pts].sort((a, b) => b.depth - a.depth);
  const top = sorted[0];
  const districts = districtSnow(pts);
  const maxByOkres = new Map(districts.map((d) => [normalizeName(d.okres), d.max]));

  drawTitle(
    ctx,
    "Snehová pokrývka na Slovensku",
    snowImageSubtitle(source, pts.length, top),
    top ? snowColor(top.depth) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 600 };
  const project = await drawBaseMap(ctx, geo, mapBox, (name) => {
    const max = maxByOkres.get(normalizeName(name));
    return max == null ? PALETTE.land : snowColor(max);
  });

  // plocha (prepínač Body / Plocha) — rovnako ako pri teplotách
  if (getHeatMode("snow")) {
    drawHeatOverlay(
      ctx,
      geo,
      project,
      snowHeatPoints(pts),
      "snow",
    );
  }

  const placed = sorted
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
    .map((p) => {
      const [px, py] = project(p.lon, p.lat);
      return { ...p, px, py };
    });
  const visible = declutter(placed, 26);

  for (const p of visible) {
    const color = snowColor(p.depth);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(p.px, p.py, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = "800 13px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.depth), p.px, p.py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  const scaleH = drawSnowScale(ctx, 48, mapBox.y + mapBox.h + 16, W - 96);

  let y = mapBox.y + mapBox.h + 16 + scaleH + 18;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    pts.length ? snowImageTopLabel(source, pts.length, visible.length) : snowImageEmptyText(source),
    48,
    y,
  );
  y += 26;

  const cardW = 352;
  const cardH = 60;
  const gap = 16;
  let cx = 48;
  for (const [i, p] of sorted.slice(0, 5).entries()) {
    if (cx + cardW > W - 48 && i > 0) {
      cx = 48;
      y += cardH + gap;
    }
    drawSnowCard(ctx, cx, y, cardW, cardH, snowPlace(p), `${p.depth} cm`, snowColor(p.depth));
    cx += cardW + gap;
  }

  drawFooter(ctx, snowImageDataLine(source, hm(new Date().toISOString())));

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
