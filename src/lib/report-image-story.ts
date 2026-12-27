import { periodText, type ReportPeriod } from "@/lib/report-period";
import { finishMap } from "@/lib/export-view";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import type { CountryCode } from "@/lib/countries";
import type { Report } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import { radiusKmForJav } from "@/lib/report-extent";
import {
  PALETTE,
  REPORTS_IMAGE_COUNTRY,
  drawBaseMap,
  drawChip,
  drawGlassPanel,
  drawSectionTitle,
  normalize,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";

import {
  STORY_H,
  STORY_M,
  STORY_W,
  canvasToResult,
  createStoryCanvas,
  drawStoryFooter as drawFooter,
  drawStoryHeader as drawHeader,
  drawStoryTitle as drawTitle,
  loadStoryAssets,
  storyBackground,
} from "@/lib/story-image";

const W = STORY_W;
const H = STORY_H;
const M = STORY_M;

export { STORY_W, STORY_H };

/** Story verzia prehľadu hlásení (1080 × 1920). */
export async function renderReportsStoryImage(
  reports: Report[],
  country: CountryCode = "SK",
  period: ReportPeriod = 0,
): Promise<ReportImageResult> {
  const conf = REPORTS_IMAGE_COUNTRY[country];
  const title = period ? conf.title.replace("aktuálnych ", "") : conf.title;
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);

  const { logo, geo: geoRes } = await loadStoryAssets(conf.geo);

  drawHeader(ctx, logo, title);

  const byType = new Map<string, number>();
  for (const r of reports) byType.set(r.typ_javu, (byType.get(r.typ_javu) ?? 0) + 1);
  const typeList = [...byType.entries()].sort((a, b) => b[1] - a[1]);
  const dominant = typeList[0];

  const stripOkres = (s: string) => normalize(s).replace(/^okres\s+/, "");
  const typeOrder = new Map(typeList.map(([typ], i) => [typ, i] as const));
  type Entry = { label: string; color: string; typ: string };

  const buildEntries = (list: Report[], withPlace: boolean): Entry[] => {
    const seen = new Set<string>();
    const out: Entry[] = [];
    for (const r of list) {
      if (!r.okres) continue;
      const lok = (r.lokalita ?? "").trim();
      // pri vetre uvádzame konkrétnu stanicu, nie okres
      const isWind = /vietor/i.test(r.typ_javu);
      const label =
        isWind && lok
          ? lok
          : withPlace && lok && stripOkres(lok) !== stripOkres(r.okres)
            ? `${lok} (${r.okres})`
            : r.okres;
      const key = `${r.typ_javu}|${normalize(label)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ label, color: styleForJav(r.typ_javu).color, typ: r.typ_javu });
    }
    return out.sort(
      (a, b) =>
        (typeOrder.get(a.typ) ?? 99) - (typeOrder.get(b.typ) ?? 99) ||
        a.label.localeCompare(b.label, "sk"),
    );
  };

  const autoEntries = buildEntries(
    reports.filter((r) => r.is_auto),
    false,
  );
  const userEntries = buildEntries(
    reports.filter((r) => !r.is_auto),
    true,
  );

  const COLS = 2;
  const ROW_H = 26;
  const rowsAuto = Math.ceil(autoEntries.length / COLS);
  const rowsUser = Math.ceil(userEntries.length / COLS);
  const neededListH =
    28 +
    (autoEntries.length ? 24 + rowsAuto * ROW_H + 10 : 0) +
    (userEntries.length ? 24 + rowsUser * ROW_H + 10 : 0) +
    38;

  const totalLabel = `${reports.length} ${
    reports.length === 1
      ? "hlásenie"
      : reports.length >= 2 && reports.length <= 4
        ? "hlásenia"
        : "hlásení"
  }`;
  const titleY = 220;
  drawTitle(
    ctx,
    title,
    `${totalLabel} ${periodText(period)}`,
    dominant ? styleForJav(dominant[0]).color : PALETTE.accent,
    titleY,
  );

  // legenda javov nad mapou (rovnaké čipy ako na FB, môže byť na dva riadky)
  const legendY = titleY + 48;
  let lx = M;
  let ly = legendY;
  for (const [typ, count] of typeList.slice(0, 8)) {
    const label = `${typ} ${count}`;
    ctx.font = "700 20px system-ui, -apple-system, Segoe UI, sans-serif";
    const need = ctx.measureText(label).width + 54;
    if (lx + need > W - M) {
      if (ly > legendY) break;
      ly += 56;
      lx = M;
    }
    lx += drawChip(ctx, lx, ly, label, styleForJav(typ).color) + 12;
  }

  const MAP_H_MAX = 560;
  const MAP_H_MIN = 380;
  const topY = ly + 72; // pod legendou
  const bottomY = H - 136; // nad pätičkou
  // rozpis je ukotvený nad pätičkou, mapa vyplní priestor medzi legendou a rozpisom
  const listH = Math.max(180, Math.min(bottomY - topY - MAP_H_MIN - 14, neededListH + 24));
  const listYPos = bottomY - listH;
  const mapH = Math.max(MAP_H_MIN, Math.min(MAP_H_MAX, listYPos - 14 - topY));
  const mapY = topY + Math.max(0, Math.round((listYPos - 14 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
  const project = await drawBaseMap(ctx, geoRes, mapBox, () => PALETTE.land);
  const heatOn = getHeatMode("reports");
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geoRes,
      project,
      reports
        .filter((r) => r.lat != null && r.lon != null)
        .map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), v: 1 })),
      "reports",
      "density",
    );

  for (const r of heatOn ? [] : reports) {
    if (r.lat == null || r.lon == null) continue;
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    const [px, py] = project(lon, lat);
    const [, py10] = project(lon, lat + 0.09);
    const pxPerKm = Math.abs(py10 - py) / 10;
    const { color } = styleForJav(r.typ_javu);
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5, radiusKmForJav(r.typ_javu) * pxPerKm), 0, Math.PI * 2);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  for (const r of reports) {
    if (r.lat == null || r.lon == null) continue;
    const [px, py] = project(Number(r.lon), Number(r.lat));
    const { color } = styleForJav(r.typ_javu);
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
  }

  finishMap(ctx);
  const listX = M;
  const listY = listYPos;
  const listW = W - M * 2;
  drawGlassPanel(ctx, listX, listY, listW, listH, 16);

  const districtsY = listY + 24;
  drawSectionTitle(ctx, "Rozpis hlásení", listX + 24, districtsY);
  const cy = districtsY + 28;
  const limit = listY + listH - 14;

  if (!typeList.length) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = "500 21px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Zatiaľ žiadne hlásenia.", listX + 24, cy);
  }

  const ellipsize = (text: string, max: number) => {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    return `${t}…`;
  };

  const drawTypeBadge = (x: number, y: number, text: string, color: string): number => {
    ctx.font = "700 10px system-ui, -apple-system, Segoe UI, sans-serif";
    const textW = ctx.measureText(text).width;
    const padX = 6;
    const h = 14;
    const w = Math.round(textW + padX * 2);
    roundRect(ctx, x, y - h / 2, w, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + padX, y + 1);
    ctx.textBaseline = "alphabetic";
    return w;
  };

  const totalAvailable = Math.max(0, limit - cy - 48 - 12);
  const COL_W = (listW - 56) / COLS;

  const drawGroup = (
    title: string,
    entries: Entry[],
    startY: number,
    rowH: number,
    fontSize: number,
  ) => {
    if (!entries.length || rowH < 1) return startY;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.letterSpacing = "1.5px";
    ctx.fillText(title.toUpperCase(), listX + 24, startY);
    ctx.letterSpacing = "0px";
    const rowsY = startY + 24;
    const rows = Math.ceil(entries.length / COLS);
    const labelFont = `500 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    entries.forEach((item, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = listX + 24 + col * COL_W;
      const y = rowsY + row * rowH;
      const badgeW = drawTypeBadge(x, y, item.typ, item.color);
      ctx.font = labelFont;
      ctx.textBaseline = "middle";
      ctx.fillStyle = PALETTE.text;
      const maxLabelW = Math.max(20, COL_W - badgeW - 24);
      ctx.fillText(ellipsize(item.label, maxLabelW), x + badgeW + 10, y + 1);
      ctx.textBaseline = "alphabetic";
    });
    return rowsY + rows * rowH + 10;
  };

  const totalRows = rowsAuto + rowsUser;
  const rowH =
    totalRows > 0 ? Math.max(16, Math.min(ROW_H, Math.floor(totalAvailable / totalRows))) : ROW_H;
  const FONT_SIZE = Math.max(12, Math.min(18, rowH - 6));

  let gy = cy;
  gy = drawGroup("Automatické hlásenia (Okresy)", autoEntries, gy, rowH, FONT_SIZE);
  drawGroup("Hlásenia používateľov", userEntries, gy, rowH, FONT_SIZE);

  drawFooter(ctx, "Severe Weather Slovakia");

  return canvasToResult(canvas);
}
