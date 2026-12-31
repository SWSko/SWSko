import { finishMap } from "@/lib/export-view";
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { strokeRadarOutline } from "@/lib/radar-image";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { INCA_BOUNDS } from "@/lib/at-radar-bounds";
import { PL_RADAR_BOUNDS } from "@/lib/pl-districts";
import { OMSZ_BOUNDS } from "@/lib/hu-radar-bounds";

export type MapCountry = "CZ" | "AT" | "PL" | "HU";

const W = 1200;
const H = 1200;
const RADAR_ACCENT = "#38bdf8";
const STORM = "#f59e0b";

const CONF: Record<
  MapCountry,
  {
    name: string;
    overCountry: string;
    inCountry: string;
    geo: string;
    tz: string;
    radarFrames: string;
    radarImage: string;
    bounds: { south: number; west: number; north: number; east: number };
    radarSource: string;
  }
> = {
  CZ: {
    name: "Česko",
    overCountry: "nad Českom",
    inCountry: "v Česku",
    geo: "/data/cz-districts.geojson",
    tz: "Europe/Prague",
    radarFrames: "/api/public/radar/chmi/frames",
    radarImage: "/api/public/radar/chmi/image?c=2&f=",
    bounds: CHMI_RADAR_BOUNDS,
    radarSource: "Dáta: ČHMÚ open data",
  },
  AT: {
    name: "Rakúsko",
    overCountry: "nad Rakúskom",
    inCountry: "v Rakúsku",
    geo: "/data/at-districts.geojson",
    tz: "Europe/Vienna",
    radarFrames: "/api/public/radar/opera/frames",
    radarImage: "/api/public/radar/opera/image?c=2&b=at&f=",
    bounds: INCA_BOUNDS,
    radarSource: "Dáta: EUMETNET OPERA / MeteoGate",
  },
  PL: {
    name: "Poľsko",
    overCountry: "nad Poľskom",
    inCountry: "v Poľsku",
    geo: "/data/pl-districts.geojson",
    tz: "Europe/Warsaw",
    radarFrames: "/api/public/radar/opera/frames",
    radarImage: "/api/public/radar/opera/image?c=2&b=pl&f=",
    bounds: PL_RADAR_BOUNDS,
    radarSource: "Dáta: EUMETNET OPERA / MeteoGate",
  },
  HU: {
    name: "Maďarsko",
    overCountry: "nad Maďarskom",
    inCountry: "v Maďarsku",
    geo: "/data/hu-districts.geojson",
    tz: "Europe/Budapest",
    radarFrames: "/api/public/radar/omsz/frames",
    radarImage: "/api/public/radar/omsz/image?c=2&p=eq&f=",
    bounds: OMSZ_BOUNDS,
    radarSource: "Dáta: HungaroMet (OMSZ)",
  },
};

async function base(country: MapCountry) {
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

export function countryMapFilename(country: MapCountry, kind: string): string {
  return `sws-${country.toLowerCase()}-${kind}-${stamp()}.png`;
}

/** Radarový snímok ČHMÚ / GeoSphere v jednotnej grafike SWS (1200 × 1200). */
export async function renderCountryRadarImage(country: MapCountry): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { conf, logo, geo } = await base(country);

  let frameImage: HTMLImageElement | null = null;
  let frameTime: number | null = null;
  try {
    const res = await fetch(conf.radarFrames);
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    const frame = (data.frames ?? []).at(-1);
    if (frame) {
      frameImage = await loadImage(`${conf.radarImage}${encodeURIComponent(frame.file)}`);
      frameTime = new Date(frame.time).getTime();
    }
  } catch {
    frameImage = null;
  }

  const time = new Date(frameTime ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: conf.tz,
  });

  drawHeader(ctx, logo, `Radar zrážok ${conf.overCountry}`);
  drawTitle(ctx, "Radarový snímok", `Snímok o ${time}`, RADAR_ACCENT);

  const mapBox = { x: 48, y: 196, w: W - 96, h: 700 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  if (frameImage) {
    const [x0, y0] = project(conf.bounds.west, conf.bounds.north);
    const [x1, y1] = project(conf.bounds.east, conf.bounds.south);
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(frameImage, x0, y0, x1 - x0, y1 - y0);
    strokeRadarOutline(ctx, geo, project);
    ctx.restore();
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 18;
  drawChip(ctx, 48, y, `Radar ${conf.name} · ${time}`, RADAR_ACCENT);
  drawDbzScale(ctx, 48, y + 76, W - 96);

  drawFooter(ctx, conf.radarSource);
  return finish(canvas);
}

export type CountryStrike = { lat: number; lon: number; time: number };

/** Mapa bleskových výbojov pre Česko/Rakúsko (1200 × 1200). */
export async function renderCountryLightningImage(
  country: MapCountry,
  strikes: CountryStrike[],
  districts: Array<[string, number]>,
  windowMinutes = 15,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { conf, logo, geo } = await base(country);

  drawHeader(ctx, logo, `Bleskové výboje — ${conf.name}`);
  drawTitle(
    ctx,
    strikes.length ? `Búrky ${conf.overCountry}` : "Bez búrkovej aktivity",
    `${strikes.length} výbojov za posledných ${windowMinutes} minút`,
    STORM,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const stormNames = new Set(districts.map(([name]) => name));
  const project = await drawBaseMap(ctx, geo, mapBox, (name) =>
    name && stormNames.has(name) ? "rgba(245,158,11,0.35)" : PALETTE.land,
  );

  for (const s of strikes) {
    const [px, py] = project(s.lon, s.lat);
    ctx.beginPath();
    ctx.arc(px, py, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }

  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 18;
  drawChip(
    ctx,
    48,
    y,
    districts.length
      ? `${districts.length} ${districts.length === 1 ? "búrkový okres" : "búrkových okresov"}`
      : `Bez búrkových okresov ${conf.inCountry}`,
    STORM,
  );
  y += 92;

  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  if (districts.length) {
    const bottom = H - 96;
    const cols = districts.length > 12 ? 3 : districts.length > 5 ? 2 : 1;
    const rows = Math.ceil(districts.length / cols);
    const rowH = Math.max(18, Math.min(34, Math.max(60, bottom - y) / rows));
    const fontSize = Math.max(12, Math.min(22, Math.round(rowH * 0.62)));
    const colW = (W - 96) / cols;
    ctx.font = `500 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    districts.forEach(([name, count], i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = 48 + col * colW;
      const ly = y + row * rowH;
      ctx.fillStyle = STORM;
      ctx.beginPath();
      ctx.arc(x + 8, ly - fontSize * 0.35, Math.max(4, fontSize * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      let text = `${i + 1}. ${name} · ${count} výb.`;
      while (ctx.measureText(text).width > colW - 44 && text.length > 6) {
        text = `${text.slice(0, -2)}…`;
      }
      ctx.fillText(text, x + 26, ly);
    });
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Momentálne nie sú ${conf.overCountry} búrkové okresy.`, 48, y);
  }

  drawFooter(ctx, "Dáta: Blitzortung.org");
  return finish(canvas);
}
