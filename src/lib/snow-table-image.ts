import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawFooter,
  drawGlassPanel,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import {
  canvasToResult,
  createStoryCanvas,
  drawStoryFooter,
  drawStoryHeader,
  drawStoryTitle,
  ellipsize,
  FONT,
  storyBackground,
} from "@/lib/story-image";
import { snowColor } from "@/lib/snow";
import { snowCountWord } from "@/lib/snow-image-common";
import { SNOW_ELEVATION_BANDS, snowTableLayout, type SnowTableRow } from "@/lib/snow-table";

export type SnowTableInput = {
  rows: SnowTableRow[];
  /** počet hlásení, z ktorých tabuľka vznikla */
  reports: number;
  hours: number;
};

const TITLE = "Sneh podľa okresov";
const meta = ({ reports, hours }: SnowTableInput) =>
  `${snowCountWord("people", reports)} od ľudí za posledných ${hours} hodín · najvyššia hodnota v cm podľa nadmorskej výšky`;
const SOURCE = "Zdroj: hlásenia ľudí na swsko.sk";

const HEAD = 46;

function drawTable(
  ctx: CanvasRenderingContext2D,
  rows: SnowTableRow[],
  box: { x: number; y: number; w: number; h: number },
  size: { minSingleRow: number; maxRow: number },
) {
  const pad = 10;
  const gap = 20;
  const layout = snowTableLayout(rows.length, box.h - HEAD - pad, size.minSingleRow, size.maxRow);
  const { columns, perColumn, rowHeight: rh } = layout;
  const colW = (box.w - gap * (columns - 1)) / columns;
  const font = Math.min(columns === 1 ? 24 : 17, Math.max(13, rh * 0.52));

  for (let c = 0; c < columns; c++) {
    const part = rows.slice(c * perColumn, (c + 1) * perColumn);
    if (!part.length) continue;
    const x = box.x + c * (colW + gap);
    drawGlassPanel(ctx, x, box.y, colW, HEAD + part.length * rh + pad, 16);

    const nameW = colW * (columns === 1 ? 0.3 : 0.37);
    const cellW = (colW - nameW - 12) / (SNOW_ELEVATION_BANDS.length + 1);
    const center = (i: number) => x + nameW + cellW * (i + 0.5);

    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 ${columns === 1 ? 17 : 13}px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("Okres", x + 16, box.y + HEAD / 2);
    ctx.textAlign = "center";
    SNOW_ELEVATION_BANDS.forEach((b, i) =>
      ctx.fillText(
        columns === 1 ? b.label : b.label.replace(" m", ""),
        center(i),
        box.y + HEAD / 2,
      ),
    );
    ctx.fillText("Najviac", center(SNOW_ELEVATION_BANDS.length), box.y + HEAD / 2);

    part.forEach((row, r) => {
      const y = box.y + HEAD + r * rh;
      const mid = y + rh / 2;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x + 12, y, colW - 24, 1);

      ctx.textAlign = "left";
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 ${font}px ${FONT}`;
      ctx.fillText(ellipsize(ctx, row.okres, nameW - 22), x + 16, mid + 1);

      ctx.textAlign = "center";
      row.cells.forEach((cell, i) => {
        if (!cell) {
          ctx.fillStyle = PALETTE.subtle;
          ctx.font = `500 ${font}px ${FONT}`;
          ctx.fillText("–", center(i), mid + 1);
          return;
        }
        const w = Math.min(cellW - 8, 96);
        ctx.beginPath();
        ctx.roundRect(center(i) - w / 2, y + 2.5, w, rh - 4, Math.min(8, rh / 4));
        ctx.fillStyle = snowColor(cell.max);
        ctx.fill();
        // svetlé odtiene do 20 cm potrebujú tmavý text
        ctx.fillStyle = cell.max > 0 && cell.max < 20 ? "#0b1628" : "#ffffff";
        ctx.font = `700 ${font}px ${FONT}`;
        ctx.fillText(String(cell.max), center(i), mid + 1);
      });
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 ${font}px ${FONT}`;
      // v dvoch úzkych stĺpcoch by sa jednotka tlačila; je uvedená v podnadpise
      ctx.fillText(
        columns === 1 ? `${row.max} cm` : String(row.max),
        center(SNOW_ELEVATION_BANDS.length),
        mid + 1,
      );
    });
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

const accent = (rows: SnowTableRow[]) => (rows[0] ? snowColor(rows[0].max) : PALETTE.accent);

/** Tabuľka snehu od ľudí pre Facebook (1200 × 1200). */
export async function renderSnowTableImage(input: SnowTableInput): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  drawHeader(ctx, await loadImage(logoAsset.url), "Snehová pokrývka");
  drawTitle(ctx, TITLE, meta(input), accent(input.rows));
  drawTable(ctx, input.rows, { x: 48, y: 202, w: 1104, h: 906 }, { minSingleRow: 30, maxRow: 56 });
  drawFooter(ctx, SOURCE);
  return canvasToResult(canvas);
}

/** Tabuľka snehu od ľudí pre Instagram Story (1080 × 1920). */
export async function renderSnowTableStoryImage(input: SnowTableInput): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  drawStoryHeader(ctx, await loadImage(logoAsset.url), "Snehová pokrývka");
  drawStoryTitle(ctx, TITLE, meta(input), accent(input.rows), 212);
  drawTable(ctx, input.rows, { x: 48, y: 270, w: 984, h: 1510 }, { minSingleRow: 30, maxRow: 64 });
  drawStoryFooter(ctx, SOURCE);
  return canvasToResult(canvas);
}
