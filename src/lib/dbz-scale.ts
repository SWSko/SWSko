import { PALETTE } from "@/lib/report-image";

/** Zjednodušená stupnica odrazivosti do zdieľaných grafík. */
export const DBZ_BANDS: { color: string; dbz: string; label: string }[] = [
  { color: "#4aa8e0", dbz: "15", label: "slabý dážď" },
  { color: "#2f7fd1", dbz: "25", label: "mierny dážď" },
  { color: "#3fbf5f", dbz: "35", label: "silný dážď" },
  { color: "#f2d13c", dbz: "45", label: "lejak" },
  { color: "#f08a2c", dbz: "50", label: "prietrž mračien" },
  { color: "#e0392b", dbz: "55", label: "prietrž, riziko krúp" },
  { color: "#b028c8", dbz: "60+", label: "extrémne jadro" },
];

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
  const seg = w / DBZ_BANDS.length;
  const grad = ctx.createLinearGradient(x, barY, x + w, barY);
  DBZ_BANDS.forEach((b, i) => {
    grad.addColorStop(DBZ_BANDS.length === 1 ? 0 : i / (DBZ_BANDS.length - 1), b.color);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(x, barY, w, barH);
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, barY, w, barH);

  // hodnoty dBZ na predeloch
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `700 ${tickSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textAlign = "center";
  DBZ_BANDS.forEach((b, i) => {
    ctx.fillText(b.dbz, x + i * seg + seg / 2, barY + barH + tickSize + 4);
  });

  // slovné popisy krajných kategórií
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 ${labelSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("slabý dážď", x, barY + barH + tickSize + labelSize + 12);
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
