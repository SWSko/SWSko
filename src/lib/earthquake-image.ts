/** Obrázok prehľadu zemetrasení v štýle SWS (canvas, len v prehliadači). */
import type { FeatureCollection } from "geojson";
import { fitText, font, roundRect } from "@/lib/ai-chart-render";
import { drawBaseMap, PALETTE } from "@/lib/report-image";
import type { CountryCode } from "@/lib/countries";
import { fmtMag, quakeColor, QUAKE_LEGEND, type PlacedQuake } from "@/lib/earthquakes";

export type QuakeImageFormat = "fb" | "story";

const SIZE: Record<QuakeImageFormat, { W: number; H: number; k: number }> = {
  fb: { W: 1200, H: 1200, k: 1.05 },
  story: { W: 1080, H: 1920, k: 1.2 },
};

export type QuakeImageInput = {
  /** hranice krajín, ktoré sa na obrázku vykreslia */
  geo: FeatureCollection;
  /** „Slovensko“ alebo „stredná Európa“ */
  areaLabel: string;
  periodLabel: string;
  minMag: number;
  quakes: PlacedQuake[];
  /** popis miesta otrasu */
  place: (q: PlacedQuake) => string;
};

const TZ = "Europe/Bratislava";
const dtf = new Intl.DateTimeFormat("sk-SK", {
  timeZone: TZ,
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export const fmtQuakeTime = (t: number) => dtf.format(t).replace(/\s(?=\d+\.)/g, " ");

export function quakeImageFilename(country: CountryCode | "all", days: number): string {
  const d = new Date().toISOString().slice(0, 10);
  return `sws-zemetrasenia-${country === "all" ? "stredna-europa" : country.toLowerCase()}-${days}d-${d}.png`;
}

/** Polomer krúžku na obrázku */
function radius(mag: number, k: number): number {
  return Math.max(6, Math.min(40, 4 + Math.max(0, mag) ** 1.7 * 2.2)) * k;
}

export async function renderQuakeImage(
  input: QuakeImageInput,
  format: QuakeImageFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const { W, H, k } = SIZE[format];
  const story = format === "story";
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const pad = 44 * k;
  const { quakes } = input;

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // ---------------------------------------------------------------- hlavička
  let y = (story ? 120 : 62) * k;
  const title = `Zemetrasenia – ${input.areaLabel}`;
  ctx.fillStyle = "#ffffff";
  fitText(ctx, title, (story ? 40 : 34) * k, W - 2 * pad, true);
  ctx.fillText(title, pad, y);
  y += 34 * k;
  const count =
    quakes.length === 1
      ? "1 otras"
      : quakes.length < 5 && quakes.length
        ? `${quakes.length} otrasy`
        : `${quakes.length} otrasov`;
  const sub = `${input.periodLabel}${input.minMag > 0 ? ` · magnitúda ${fmtMag(input.minMag)} a viac` : ""} · ${count}`;
  ctx.fillStyle = "#cbd5e1";
  fitText(ctx, sub, 18 * k, W - 2 * pad);
  ctx.fillText(sub, pad, y);
  y += 26 * k;

  // ---------------------------------------------------------------- mapa
  const ftr = (story ? 150 : 56) * k;
  const listRows = story ? 8 : 3;
  const listCols = story ? 1 : 2;
  const chipH = (story ? 64 : 58) * k;
  const listH = quakes.length
    ? Math.min(listRows, Math.ceil(quakes.length / listCols)) * (chipH + 10 * k) + 44 * k
    : 0;
  const legendH = 50 * k;
  const mapBox = { x: pad, y, w: W - 2 * pad, h: H - ftr - y - listH - legendH };
  ctx.fillStyle = "#111a2e";
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 16 * k);
  ctx.fill();
  const project = await drawBaseMap(ctx, input.geo, mapBox, () => PALETTE.land, { view: null });

  ctx.save();
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 16 * k);
  ctx.clip();
  // slabšie najprv, silné navrchu
  for (const q of [...quakes].sort((a, b) => a.mag - b.mag)) {
    const [px, py] = project(q.lon, q.lat);
    const color = quakeColor(q.mag);
    const r = radius(q.mag, k);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14 * k;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * k;
    ctx.stroke();
    ctx.restore();
    if (q.mag >= 3 && r >= 16 * k) {
      ctx.fillStyle = "#ffffff";
      ctx.font = font(13 * k, true);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fmtMag(q.mag), px, py + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
  }
  ctx.restore();
  if (!quakes.length) {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = font(26 * k, true);
    ctx.textAlign = "center";
    ctx.fillText(
      "Bez zaznamenaných otrasov",
      mapBox.x + mapBox.w / 2,
      mapBox.y + mapBox.h - 40 * k,
    );
    ctx.textAlign = "left";
  }

  // ---------------------------------------------------------------- legenda
  y = mapBox.y + mapBox.h + 36 * k;
  ctx.font = font(15 * k, true);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Magnitúda", pad, y);
  let lx = pad + ctx.measureText("Magnitúda").width + 18 * k;
  for (const l of QUAKE_LEGEND) {
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.arc(lx + 8 * k, y - 5 * k, 8 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(l.label, lx + 22 * k, y);
    lx += ctx.measureText(l.label).width + 46 * k;
  }

  // ---------------------------------------------------------------- najsilnejšie otrasy
  if (quakes.length) {
    y += 34 * k;
    ctx.fillStyle = "#e2e8f0";
    ctx.font = font(17 * k, true);
    ctx.fillText("Najsilnejšie otrasy", pad, y);
    y += 14 * k;
    const gap = 12 * k;
    const chipW = (W - 2 * pad - gap * (listCols - 1)) / listCols;
    const top = [...quakes]
      .sort((a, b) => b.mag - a.mag || b.time - a.time)
      .slice(0, listRows * listCols);
    top.forEach((q, i) => {
      const cx = pad + (i % listCols) * (chipW + gap);
      const cy = y + Math.floor(i / listCols) * (chipH + 10 * k);
      ctx.fillStyle = "#111a2e";
      roundRect(ctx, cx, cy, chipW, chipH, 10 * k);
      ctx.fill();
      const color = quakeColor(q.mag);
      ctx.fillStyle = color;
      ctx.fillRect(cx, cy + 10 * k, 5 * k, chipH - 20 * k);
      const mag = `M ${fmtMag(q.mag)}`;
      ctx.font = font(20 * k, true);
      const mw = ctx.measureText(mag).width;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "right";
      ctx.fillText(mag, cx + chipW - 14 * k, cy + chipH / 2 + 7 * k);
      ctx.textAlign = "left";
      const place = input.place(q);
      ctx.fillStyle = "#e2e8f0";
      fitText(ctx, place, 16 * k, chipW - mw - 44 * k, true);
      ctx.fillText(place, cx + 18 * k, cy + 25 * k);
      ctx.fillStyle = "#94a3b8";
      ctx.font = font(14 * k);
      ctx.fillText(
        `${fmtQuakeTime(q.time)} · hĺbka ${Math.round(q.depth)} km`,
        cx + 18 * k,
        cy + 47 * k,
      );
    });
  }

  // ---------------------------------------------------------------- pätička
  const by = story ? H - 70 * k : H - 20 * k;
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(14 * k);
  ctx.fillText("Zdroj: EMSC (seismicportal.eu)", pad, by);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(17 * k, true);
  ctx.fillText("Severe Weather Slovakia · swsko.sk", W - pad, by);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Obrázok sa nepodarilo vytvoriť."))), "image/png"),
  );
  return { dataUrl: c.toDataURL("image/png"), blob };
}
