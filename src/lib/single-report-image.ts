import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import type { CountryCode } from "@/lib/countries";
import { finishMap } from "@/lib/export-view";
import { styleForJav } from "@/lib/jav-style";
import { radiusKmForJav } from "@/lib/report-extent";
import type { Report } from "@/lib/reports.functions";
import {
  IMG_W as W,
  IMG_H as H,
  PALETTE,
  REPORTS_IMAGE_COUNTRY,
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawGlassPanel,
  drawHeader,
  drawSectionTitle,
  drawTitle,
  drawWrapped,
  loadImage,
  normalize,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

function whenText(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });
  const time = d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  return `${date} o ${time}`;
}

/** Jedno hlásenie ako grafika: jav, miesto, kto a kedy, mapa s bodom, text a fotka. */
export async function renderSingleReportImage(
  r: Report,
  country: CountryCode = "SK",
): Promise<ReportImageResult> {
  const conf = REPORTS_IMAGE_COUNTRY[country];
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo, photo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch(conf.geo).then((res) => res.json() as Promise<FeatureCollection>),
    r.obrazok_url ? loadImage(r.obrazok_url) : Promise.resolve(null),
  ]);
  const { color } = styleForJav(r.typ_javu);
  const author = r.is_auto ? "automatická stanica" : r.author_name?.trim() || "Anonym";

  drawHeader(ctx, logo, "Hlásenie počasia");
  drawTitle(
    ctx,
    `${r.typ_javu} — ${r.lokalita}`,
    `${r.is_auto ? "Zaznamenala" : "Nahlásil(a)"} ${author} · ${whenText(r.created_at)}`,
    color,
  );

  // čipy: jav a okres
  const chipY = 196;
  let cx = 48;
  cx += drawChip(ctx, cx, chipY, r.typ_javu, color) + 12;
  if (r.okres)
    drawChip(ctx, cx, chipY, `okres ${r.okres.replace(/^okres\s+/i, "")}`, "rgba(148,163,184,0.9)");

  // mapa – okres hlásenia zvýraznený, miesto s dosahom javu
  const text = r.text_hlasenia?.trim() ?? "";
  const hasPanel = !!photo || !!text;
  const mapBox = { x: 48, y: chipY + 60, w: W - 96, h: hasPanel ? (photo ? 470 : 600) : 790 };
  const okres = r.okres ? normalize(r.okres.replace(/^okres\s+/i, "")) : null;
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land, {
    glow: (name) => (okres && normalize(name) === okres ? color : null),
  });
  if (r.lat != null && r.lon != null) {
    const [px, py] = project(Number(r.lon), Number(r.lat));
    const [, py10] = project(Number(r.lon), Number(r.lat) + 0.09);
    const pxPerKm = Math.abs(py10 - py) / 10;
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, Math.max(10, radiusKmForJav(r.typ_javu) * pxPerKm), 0, Math.PI * 2);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    // tmavý lem – bod je vidieť aj pri svetlých javoch (sneh) na zvýraznenom okrese
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(7,11,20,0.85)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }
  finishMap(ctx);

  // panel s fotkou a textom
  if (hasPanel) {
    const py = mapBox.y + mapBox.h + 18;
    const ph = H - 96 - py;
    drawGlassPanel(ctx, 48, py, W - 96, ph, 16);
    let tx = 48 + 24;
    if (photo) {
      const box = { x: 48 + 16, y: py + 16, w: Math.round((ph - 32) * 1.35), h: ph - 32 };
      // výrez fotky „cover“
      const s = Math.max(box.w / photo.naturalWidth, box.h / photo.naturalHeight);
      const sw = box.w / s;
      const sh = box.h / s;
      ctx.save();
      roundRect(ctx, box.x, box.y, box.w, box.h, 12);
      ctx.clip();
      ctx.drawImage(
        photo,
        (photo.naturalWidth - sw) / 2,
        (photo.naturalHeight - sh) / 2,
        sw,
        sh,
        box.x,
        box.y,
        box.w,
        box.h,
      );
      ctx.restore();
      tx = box.x + box.w + 24;
    }
    drawSectionTitle(ctx, "Popis od pozorovateľa", tx, py + 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 24px ${FONT}`;
    drawWrapped(
      ctx,
      text || "Bez popisu.",
      tx,
      py + 74,
      W - 48 - 24 - tx,
      34,
      Math.max(1, Math.floor((ph - 90) / 34)),
    );
  }

  drawFooter(ctx, "Hlásenia na swsko.sk/hlasenia");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function singleReportImageFilename(r: Report): string {
  const slug = normalize(`${r.typ_javu}-${r.lokalita}`)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return `sws-hlasenie-${slug || "pocasie"}.png`;
}
