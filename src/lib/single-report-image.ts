import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import type { CountryCode } from "@/lib/countries";
import { finishMap, type ViewBox } from "@/lib/export-view";
import { styleForJav } from "@/lib/jav-style";
import { radiusKmForJav } from "@/lib/report-extent";
import { photoSrc } from "@/lib/report-photo";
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
  polygonsOf,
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
    r.obrazok_url ? loadImage(photoSrc(r.obrazok_url)!) : Promise.resolve(null),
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

  const text = r.text_hlasenia?.trim() ?? "";
  const okres = r.okres ? normalize(r.okres.replace(/^okres\s+/i, "")) : null;
  const top = chipY + 60;
  const bottom = H - 96;

  // mapa – okres hlásenia zvýraznený, miesto s dosahom javu
  const drawMap = async (box: { x: number; y: number; w: number; h: number }) => {
    const project = await drawBaseMap(ctx, geo, box, () => PALETTE.land, {
      glow: (name) => (okres && normalize(name) === okres ? color : null),
      // vlastný výrez okolo miesta hlásenia – nie priblíženie mapy na stránke
      view: reportView(
        geo,
        okres,
        r.lat != null && r.lon != null ? [Number(r.lon), Number(r.lat)] : null,
        box,
      ),
    });
    if (r.lat != null && r.lon != null) {
      const [px, py] = project(Number(r.lon), Number(r.lat));
      const [, py10] = project(Number(r.lon), Number(r.lat) + 0.09);
      const pxPerKm = Math.abs(py10 - py) / 10;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, Math.max(8, radiusKmForJav(r.typ_javu) * pxPerKm), 0, Math.PI * 2);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
      // tmavý lem – bod je vidieť aj pri svetlých javoch (sneh) na zvýraznenom okrese
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(7,11,20,0.85)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
    finishMap(ctx);
  };

  const drawText = (x: number, y: number, w: number, h: number) => {
    drawGlassPanel(ctx, x, y, w, h, 16);
    drawSectionTitle(ctx, "Popis od pozorovateľa", x + 24, y + 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 24px ${FONT}`;
    drawWrapped(
      ctx,
      text || "Bez popisu.",
      x + 24,
      y + 74,
      w - 48,
      34,
      Math.max(1, Math.floor((h - 90) / 34)),
    );
  };

  if (photo) {
    // fotka veľká hore, pod ňou mapa s miestom a popis
    const pb = { x: 48, y: top, w: W - 96, h: 480 };
    const s = Math.max(pb.w / photo.naturalWidth, pb.h / photo.naturalHeight);
    const sw = pb.w / s;
    const sh = pb.h / s;
    ctx.save();
    roundRect(ctx, pb.x, pb.y, pb.w, pb.h, 18);
    ctx.clip();
    ctx.drawImage(
      photo,
      (photo.naturalWidth - sw) / 2,
      (photo.naturalHeight - sh) / 2,
      sw,
      sh,
      pb.x,
      pb.y,
      pb.w,
      pb.h,
    );
    ctx.restore();
    ctx.save();
    roundRect(ctx, pb.x, pb.y, pb.w, pb.h, 18);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const rowY = pb.y + pb.h + 18;
    const rowH = bottom - rowY;
    const mapW = text ? 620 : W - 96;
    await drawMap({ x: 48, y: rowY, w: mapW, h: rowH });
    if (text) drawText(48 + mapW + 18, rowY, W - 96 - mapW - 18, rowH);
  } else {
    const mapH = text ? 600 : bottom - top;
    await drawMap({ x: 48, y: top, w: W - 96, h: mapH });
    if (text) drawText(48, top + mapH + 18, W - 96, bottom - (top + mapH + 18));
  }

  drawFooter(ctx, "Hlásenia na swsko.sk/hlasenia");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

/**
 * Výrez obrázka hlásenia: celý okres hlásenia s okolím, stred na mieste hlásenia,
 * pomer strán podľa rámu mapy. Bez okresu aj miesta = celá krajina (null).
 */
export function reportView(
  geo: FeatureCollection,
  okres: string | null,
  point: [number, number] | null,
  box: { w: number; h: number },
): ViewBox | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const f = okres
    ? geo.features.find(
        (x) => normalize((x.properties as { name?: string } | null)?.name ?? "") === okres,
      )
    : undefined;
  if (f) {
    for (const ring of polygonsOf(f))
      for (const [lon, lat] of ring as [number, number][]) {
        minLon = Math.min(minLon, lon);
        maxLon = Math.max(maxLon, lon);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
  }
  const [cx, cy] = point ?? (f ? [(minLon + maxLon) / 2, (minLat + maxLat) / 2] : [NaN, NaN]);
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  // okres celý v zábere + okraj; najmenej ~50 × 50 km okolo miesta
  let hx = Math.max(0.35, f ? Math.max(cx - minLon, maxLon - cx) * 1.3 : 0);
  let hy = Math.max(0.22, f ? Math.max(cy - minLat, maxLat - cy) * 1.3 : 0);
  const kx = Math.cos((cy * Math.PI) / 180);
  const ratio = box.w / box.h;
  if ((hx * kx) / hy < ratio) hx = (hy * ratio) / kx;
  else hy = (hx * kx) / ratio;
  return { west: cx - hx, east: cx + hx, south: cy - hy, north: cy + hy };
}

export function singleReportImageFilename(r: Report): string {
  const slug = normalize(`${r.typ_javu}-${r.lokalita}`)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return `sws-hlasenie-${slug || "pocasie"}.png`;
}
