import { DBZ_SCALE_MAX, DBZ_TICKS, dbzStops } from "@/lib/dbz-colors";
import { PALETTE } from "@/lib/report-image";

/** Farebný pás odrazivosti; popisky dBZ kreslí volajúci podľa `dbzTickX`. */
export function fillDbzBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  dbzStops().forEach((s) => grad.addColorStop(s.at, s.color));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

export const dbzTickX = (dbz: number, x: number, w: number) => x + (dbz / DBZ_SCALE_MAX) * w;

/**
 * Vykreslí vodorovnú farebnú stupnicu odrazivosti (dBZ) s krátkym vysvetlením.
 * Vracia výšku vykresleného bloku.
 */
export function drawDbzScale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  opts: { note?: string; compact?: boolean } = {},
): number {
  const compact = opts.compact ?? false;
  const barH = compact ? 14 : 18;
  const titleSize = compact ? 13 : 15;
  const tickSize = compact ? 12 : 14;
  const labelSize = compact ? 12 : 14;

  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 ${titleSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.fillText("ODRAZIVOSŤ RADARU (dBZ)", x, y);

  const barY = y + 12;
  fillDbzBar(ctx, x, barY, w, barH);
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, barY, w, barH);

  // hodnoty dBZ na predeloch
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `700 ${tickSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
  DBZ_TICKS.forEach((v) => {
    ctx.textAlign = v ? "center" : "left";
    ctx.fillText(String(v), dbzTickX(v, x, w), barY + barH + tickSize + 4);
  });

  // slovné popisy krajných kategórií
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 ${labelSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("veľmi slabé zrážky", x, barY + barH + tickSize + labelSize + 12);
  ctx.textAlign = "right";
  ctx.fillText("prietrž mračien, krúpy", x + w, barY + barH + tickSize + labelSize + 12);

  let bottom = barY + barH + tickSize + labelSize + 12;
  const note =
    opts.note ??
    "Radar meria, koľko signálu sa odrazí od kvapiek a krúp — vyššie dBZ znamená intenzívnejšie zrážky.";
  if (note) {
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.subtle;
    ctx.font = `500 ${labelSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    bottom += labelSize + 8;
    ctx.fillText(note, x, bottom);
  }
  ctx.textAlign = "left";
  ctx.restore();
  return bottom - y;
}
