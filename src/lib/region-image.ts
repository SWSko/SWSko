import type { Feature, FeatureCollection } from "geojson";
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
  polygonsOf,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { INCA_BOUNDS } from "@/lib/at-radar-bounds";
import { PL_RADAR_BOUNDS } from "@/lib/pl-districts";
import { OMSZ_BOUNDS } from "@/lib/hu-radar-bounds";
import { styleForJav } from "@/lib/jav-style";
import { toKmh, windLevel, WIND_LEVEL_COLOR } from "@/lib/wind-constants";
import type { Report } from "@/lib/reports.functions";
import type { SynopticFrame } from "@/lib/synoptic";

const W = 1200;
const H = 1200;
const ACCENT = "#38bdf8";

export type RegionLayer = "radar" | "blesky" | "vietor" | "hlasenia" | "teploty" | "tlak" | "fronty";

export type RegionImageInput = {
  layers: RegionLayer[];
  reports: Report[];
  gusts: { lat: number; lon: number; gust: number; name: string }[];
  strikes: { lat: number; lon: number }[];
  temps: { lat: number; lon: number; temp: number }[];
  synopticFrame: SynopticFrame | null;
};

const GEO_URLS = [
  "/data/sk-districts.geojson",
  "/data/cz-districts.geojson",
  "/data/at-districts.geojson",
  "/data/pl-districts.geojson",
  "/data/hu-districts.geojson",
];

const OUTLINE_URLS = [
  "/data/sk-outline.geojson",
  "/data/cz-outline.geojson",
  "/data/at-outline.geojson",
  "/data/pl-outline.geojson",
  "/data/hu-outline.geojson",
];

const RADARS = [
  { frames: "/api/public/radar/shmu/frames", image: "/api/public/radar/shmu/image?f=", bounds: SHMU_BOUNDS },
  { frames: "/api/public/radar/chmi/frames", image: "/api/public/radar/chmi/image?f=", bounds: CHMI_RADAR_BOUNDS },
  { frames: "/api/public/radar/opera/frames", image: "/api/public/radar/opera/image?b=at&f=", bounds: INCA_BOUNDS },
  { frames: "/api/public/radar/opera/frames", image: "/api/public/radar/opera/image?b=pl&f=", bounds: PL_RADAR_BOUNDS },
  { frames: "/api/public/radar/omsz/frames", image: "/api/public/radar/omsz/image?f=", bounds: OMSZ_BOUNDS },
];

const LAYER_LABEL: Record<RegionLayer, string> = {
  radar: "Zrážky",
  blesky: "Blesky",
  vietor: "Vietor",
  hlasenia: "Hlásenia",
  teploty: "Teplota vzduchu",
  tlak: "Tlak",
  fronty: "Fronty",
};

function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function regionImageFilename(): string {
  return `sws-sk-a-okolie-${stamp()}.png`;
}

async function loadRadarFrames() {
  const out: { img: HTMLImageElement; bounds: typeof SHMU_BOUNDS }[] = [];
  await Promise.all(
    RADARS.map(async (r) => {
      try {
        const res = await fetch(r.frames);
        const data = (await res.json()) as { frames?: { file: string }[] };
        const frame = (data.frames ?? []).at(-1);
        if (!frame) return;
        const img = await loadImage(`${r.image}${encodeURIComponent(frame.file)}`);
        if (img) out.push({ img, bounds: r.bounds });

      } catch {
        /* radar bez snímky sa preskočí */
      }
    }),
  );
  return out;
}

/** Súhrnná mapa SK + CZ + AT s presne tými vrstvami, ktoré má používateľ zapnuté. */
export async function renderRegionImage(input: RegionImageInput): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const has = (k: RegionLayer) => input.layers.includes(k);

  const [logo, sets, outlines, radars] = await Promise.all([
    loadImage(logoAsset.url),
    Promise.all(GEO_URLS.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>))),
    Promise.all(OUTLINE_URLS.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>))),
    has("radar") ? loadRadarFrames() : Promise.resolve([]),
  ]);

  const geo: FeatureCollection = {
    type: "FeatureCollection",
    features: sets.flatMap((s) => s.features ?? []),
  };

  const time = new Date().toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

  drawHeader(ctx, logo, "Počasie SK a okolie");
  drawTitle(
    ctx,
    "Slovensko, Česko, Rakúsko, Poľsko a Maďarsko",
    input.layers.length
      ? `${input.layers.map((l) => LAYER_LABEL[l]).join(" · ")} — stav o ${time}`
      : `Stav o ${time}`,
    ACCENT,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  ctx.save();
  ctx.beginPath();
  ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
  ctx.clip();

  for (const r of radars) {
    const [x0, y0] = project(r.bounds.west, r.bounds.north);
    const [x1, y1] = project(r.bounds.east, r.bounds.south);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(r.img, x0, y0, x1 - x0, y1 - y0);
  }
  ctx.globalAlpha = 1;

  if (has("tlak") && input.synopticFrame) {
    ctx.save();
    ctx.strokeStyle = "rgba(226,232,240,0.88)";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 13px system-ui, sans-serif";
    for (const line of input.synopticFrame.isobars) {
      ctx.beginPath();
      line.points.forEach(([lat, lon], index) => {
        const [px, py] = project(lon, lat);
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.lineWidth = line.value % 10 === 0 ? 2 : 1.2;
      ctx.stroke();
      const labelAt = line.points[Math.floor(line.points.length / 2)];
      if (labelAt) {
        const [px, py] = project(labelAt[1], labelAt[0]);
        ctx.fillText(String(line.value), px + 3, py - 3);
      }
    }
    ctx.textAlign = "center";
    for (const center of input.synopticFrame.centers) {
      const [px, py] = project(center.lon, center.lat);
      ctx.fillStyle = center.kind === "high" ? "#38bdf8" : "#fb7185";
      ctx.font = "900 29px system-ui, sans-serif";
      ctx.fillText(center.kind === "high" ? "V" : "N", px, py);
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.fillText(String(center.value), px, py + 15);
    }
    ctx.restore();
  }

  if (has("fronty") && input.synopticFrame) {
    const colors = { cold: "#38bdf8", warm: "#fb7185", occluded: "#c084fc" } as const;
    ctx.save();
    for (const front of input.synopticFrame.fronts) {
      ctx.beginPath();
      front.points.forEach(([lat, lon], index) => {
        const [px, py] = project(lon, lat);
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = colors[front.type];
      ctx.lineWidth = 4;
      ctx.stroke();
      for (let i = 1; i < front.points.length; i += 3) {
        const [px, py] = project(front.points[i][1], front.points[i][0]);
        ctx.fillStyle = colors[front.type];
        ctx.font = "900 18px system-ui, sans-serif";
        ctx.fillText(front.type === "cold" ? "▲" : front.type === "warm" ? "●" : i % 2 ? "▲" : "●", px, py);
      }
    }
    ctx.restore();
  }

  if (has("blesky")) {
    for (const s of input.strikes) {
      const [px, py] = project(s.lon, s.lat);
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
    }
  }

  if (has("vietor")) {
    for (const g of input.gusts) {
      const lvl = windLevel(g.gust);
      if (lvl === "none") continue;
      const [px, py] = project(g.lon, g.lat);
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = WIND_LEVEL_COLOR[lvl];
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  if (has("hlasenia")) {
    for (const r of input.reports) {
      if (r.lat == null || r.lon == null) continue;
      const s = styleForJav(r.typ_javu);
      const [px, py] = project(r.lon, r.lat);
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.92;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  if (has("teploty")) {
    ctx.font = "800 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    for (const t of input.temps) {
      const [px, py] = project(t.lon, t.lat);
      const label = `${Math.round(t.temp)}°`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(2,6,23,0.85)";
      ctx.strokeText(label, px, py + 6);
      ctx.fillStyle = tempColor(t.temp);
      ctx.fillText(label, px, py + 6);
    }
    ctx.textAlign = "left";
  }
  // hranice štátov — zvýraznené, ale jemnejšie ako na živej mape
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(2,6,23,0.9)";
  ctx.shadowBlur = 4;
  for (const o of outlines) {
    for (const f of (o.features ?? []) as Feature[]) {
      ctx.beginPath();
      for (const ring of polygonsOf(f)) {
        ring.forEach(([lon, lat], i) => {
          const [px, py] = project(lon as number, lat as number);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.restore();

  let y = mapBox.y + mapBox.h + 26;
  let x = 48;
  const chip = (text: string, color: string) => {
    drawChip(ctx, x, y, text, color);
    x += Math.max(240, text.length * 13 + 60);
    if (x > W - 260) {
      x = 48;
      y += 92;
    }
  };

  if (has("radar")) chip(`Radar · ${radars.length} zdroje`, ACCENT);
  if (has("blesky")) chip(`${input.strikes.length} výbojov`, "#f59e0b");
  if (has("vietor")) {
    const top = input.gusts.reduce((a, b) => (b.gust > (a?.gust ?? 0) ? b : a), input.gusts[0]);
    chip(
      top ? `Najsilnejší náraz ${toKmh(top.gust)} km/h · ${top.name}` : "Bez výrazných nárazov",
      "#14b8a6",
    );
  }
  if (has("hlasenia")) chip(`${input.reports.length} hlásení`, "#8b5cf6");
  if (has("teploty")) {
    const vals = input.temps.map((t) => t.temp);
    chip(
      vals.length
        ? `Teplota vzduchu ${Math.round(Math.min(...vals))} °C až ${Math.round(Math.max(...vals))} °C`
        : "Teplota vzduchu nedostupná",
      "#fb923c",
    );
  }
  if (has("tlak") && input.synopticFrame) {
    chip(
      `Tlak · platnosť ${new Date(input.synopticFrame.validTime).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })}`,
      "#e2e8f0",
    );
  }
  if (has("fronty") && input.synopticFrame) {
    chip(`${input.synopticFrame.fronts.length} frontálnych rozhraní`, "#c084fc");
  }

  if (has("radar")) {
    drawDbzScale(ctx, 48, Math.min(y + 76, H - 150), W - 96);
  }

  drawFooter(ctx, `Dáta: SHMÚ, ČHMÚ, GeoSphere Austria, Blitzortung.org${has("tlak") || has("fronty") ? ", DWD ICON-EU (CC BY 4.0)" : ""}`);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
