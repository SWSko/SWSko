/** Smer vetra — spoločné pomocné funkcie (klientsky bezpečné). */
const DIRS = [
  "S",
  "SSV",
  "SV",
  "VSV",
  "V",
  "VJV",
  "JV",
  "JJV",
  "J",
  "JJZ",
  "JZ",
  "ZJZ",
  "Z",
  "ZSZ",
  "SZ",
  "SSZ",
];

/** Skratka smeru, odkiaľ vietor fúka (16 smerov), napr. 315 → „SZ". */
export function dirLabel(deg: number): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return DIRS[i]!;
}

export function validDir(deg: number | null | undefined): deg is number {
  return typeof deg === "number" && Number.isFinite(deg);
}

/** HTML šípka ukazujúca, KAM vietor fúka (meteorologický smer + 180°). */
export function dirArrowHtml(deg: number | null | undefined, color: string, size = 12): string {
  if (!validDir(deg)) return "";
  const rot = (deg + 180) % 360;
  return `<svg width="${size}" height="${size}" viewBox="0 0 12 12" style="transform:rotate(${rot}deg);display:inline-block;vertical-align:middle;margin-left:1px" aria-hidden="true"><path d="M6 0.5 L10 8 L6 6.2 L2 8 Z" fill="${color}"/></svg>`;
}

/** Kreslenie šípky na canvas (rovnaký význam ako dirArrowHtml). */
export function drawDirArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  deg: number,
  color: string,
  size = 9,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(((deg + 180) * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, size * 0.6);
  ctx.lineTo(0, size * 0.25);
  ctx.lineTo(-size * 0.7, size * 0.6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
