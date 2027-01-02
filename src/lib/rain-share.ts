/** Obrázok a video úhrnu zrážok za 24 hodín (FB 1080 × 1080, Story 1080 × 1920). */
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import type { RainDay } from "@/hooks/useRainAnalysis";
import { videoDimensions, type VideoFormat } from "@/lib/map-video";
import { dayPeaks, fmtRain, HOUR, peaksTitle, RAIN_HOURS, rainTotalAt } from "@/lib/rain-analysis";
import { paintRain, RAIN_GRID, RAIN_SCALE, toCell } from "@/lib/rain-grid";
import { loadRainBorders } from "@/lib/rain-borders";
import { rainMoment } from "@/lib/rain-time";
import { drawCloudScape, loadImage, PALETTE, polygonsOf, roundRect } from "@/lib/report-image";
import { okresFinder } from "@/lib/weather-story";

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
const M = 48;
const FPS = 12;
/** snímky videa: 4 na hodinu, na konci chvíľu ostane celý úhrn */
const PER_HOUR = 4;
const HOLD_START = 8;
const HOLD_END = 40;
/** výrez okolo Slovenska */
const VIEW = { west: 16.55, east: 22.85, south: 47.55, north: 49.8 };

/** Pri Story prekrýva horný a dolný okraj rozhranie Instagramu. */
const LAYOUT = {
  fb: { brand: 66, title: 150, size: 54, time: 200, map: 228, legend: 838, peaks: 950, foot: 1046 },
  story: {
    brand: 300,
    title: 410,
    size: 68,
    time: 476,
    map: 524,
    legend: 1142,
    peaks: 1284,
    foot: 1610,
  },
};

const lines = (geo: FeatureCollection): number[][][] =>
  geo.features.flatMap((f) =>
    f.geometry.type === "LineString"
      ? [f.geometry.coordinates]
      : f.geometry.type === "MultiLineString"
        ? f.geometry.coordinates
        : polygonsOf(f),
  );

async function createCanvas(day: RainDay, format: VideoFormat) {
  const { width, height } = videoDimensions(format);
  const make = () => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Prehliadač nepodporuje kreslenie obrázkov.");
    return [c, ctx] as const;
  };
  const [canvas, ctx] = make();
  const [base, b] = make();
  const [top, over] = make();
  const [geo, logo] = await Promise.all([loadRainBorders(), loadImage(logoAsset.url)]);
  const okres = okresFinder(geo.districts);
  const L = LAYOUT[format];

  /* mapa je v projekcii mriežky, plochy sa teda len zväčšia */
  const [x0, y0] = toCell(VIEW.north, VIEW.west);
  const [x1, y1] = toCell(VIEW.south, VIEW.east);
  const box = { x: 24, y: L.map, w: width - 48, h: 0 };
  const scale = box.w / (x1 - x0);
  box.h = (y1 - y0) * scale;
  const at = (lat: number, lon: number): [number, number] => {
    const [x, y] = toCell(lat, lon);
    return [box.x + (x - x0) * scale, box.y + (y - y0) * scale];
  };
  const clip = (c: CanvasRenderingContext2D) => {
    roundRect(c, box.x, box.y, box.w, box.h, 18);
    c.clip();
  };
  const text = (
    c: CanvasRenderingContext2D,
    value: string,
    x: number,
    y: number,
    font: string,
    color: string = PALETTE.text,
    align: CanvasTextAlign = "left",
  ) => {
    c.font = `${font} ${FONT}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillText(value, x, y);
  };

  /* ---- nemenný podklad ---- */
  await drawCloudScape(b, width, height);
  if (logo) {
    b.save();
    roundRect(b, M, L.brand - 36, 48, 48, 11);
    b.clip();
    b.drawImage(logo, M, L.brand - 36, 48, 48);
    b.restore();
  }
  text(b, "Severe Weather Slovakia", M + (logo ? 62 : 0), L.brand - 2, "700 26px");
  text(b, "swsko.sk", width - M, L.brand - 2, "700 26px", PALETTE.accent, "right");
  text(b, "Úhrn zrážok za 24 hodín", M, L.title, `800 ${L.size}px`);
  const sw = (width - 2 * M) / RAIN_SCALE.length;
  RAIN_SCALE.forEach((s, i) => {
    b.fillStyle = s.color;
    b.fillRect(M + i * sw, L.legend, sw + 0.5, 26);
    text(b, String(s.mm).replace(".", ","), M + i * sw, L.legend + 52, "600 20px");
  });
  text(b, "mm", width - M, L.legend - 10, "600 20px", PALETTE.muted, "right");
  text(
    b,
    `Zdroj: SHMÚ, odhad z radaru a ${day.gauges.length} zrážkomerov`,
    M,
    L.foot,
    "500 22px",
    PALETTE.muted,
  );
  text(b, "swsko.sk/zrazky", width - M, L.foot, "600 23px", PALETTE.text, "right");

  /* ---- hranice nad plochami ---- */
  over.save();
  clip(over);
  over.lineJoin = "round";
  const stroke = (geoData: FeatureCollection, color: string, w: number) => {
    over.beginPath();
    for (const line of lines(geoData))
      line.forEach(([lon, lat], i) => {
        const [x, y] = at(lat!, lon!);
        if (i) over.lineTo(x, y);
        else over.moveTo(x, y);
      });
    over.strokeStyle = color;
    over.lineWidth = w;
    over.stroke();
  };
  stroke(geo.districts, "rgba(11, 18, 32, 0.3)", 1);
  stroke(geo.neighbours, "rgba(11, 18, 32, 0.7)", 1.6);
  stroke(geo.outline, "rgba(11, 18, 32, 0.95)", 2.8);
  over.restore();

  const rain = document.createElement("canvas");
  const draw = (hour: number) => {
    const values = rainTotalAt(day, hour);
    ctx.drawImage(base, 0, 0);
    paintRain(rain, values);
    const zoom = rain.width / RAIN_GRID.cols;
    ctx.save();
    clip(ctx);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      rain,
      x0 * zoom,
      y0 * zoom,
      (x1 - x0) * zoom,
      (y1 - y0) * zoom,
      box.x,
      box.y,
      box.w,
      box.h,
    );
    ctx.restore();
    ctx.drawImage(top, 0, 0);

    const peaks = dayPeaks(day, hour, values, okres, format === "fb" ? 3 : 5);
    for (const p of peaks) {
      const [x, y] = at(p.lat, p.lon);
      const label = fmtRain(p.mm);
      ctx.font = `800 26px ${FONT}`;
      const w = ctx.measureText(label).width + 24;
      roundRect(ctx, x - w / 2, y - 19, w, 38, 19);
      ctx.fillStyle = "#0b1422";
      ctx.fill();
      text(ctx, label, x, y + 9, "800 26px", "#ffffff", "center");
    }

    const now = day.from + hour * HOUR;
    const size = format === "fb" ? 30 : 36;
    text(ctx, `od ${rainMoment(day.from)} do `, M, L.time, `500 ${size}px`, PALETTE.muted);
    const w = ctx.measureText(`od ${rainMoment(day.from)} do `).width;
    text(ctx, rainMoment(now), M + w, L.time, `800 ${size}px`);

    if (format === "fb") {
      const col = (width - 2 * M) / 3;
      peaks.forEach((p, i) => {
        text(ctx, `${fmtRain(p.mm)} mm`, M + i * col, L.peaks, "800 32px");
        text(ctx, `okres ${p.okres}`, M + i * col, L.peaks + 30, "500 21px", PALETTE.muted);
      });
    } else if (peaks.length) {
      text(ctx, peaksTitle(day), M, L.peaks, "700 32px");
      peaks.forEach((p, i) => {
        const y = L.peaks + 54 + i * 48;
        text(ctx, `okres ${p.okres}`, M, y, "500 30px", PALETTE.muted);
        text(ctx, `${fmtRain(p.mm)} mm`, width - M, y, "800 32px", PALETTE.text, "right");
      });
    }
  };
  return { canvas, draw };
}

export async function renderRainImage(day: RainDay, format: VideoFormat): Promise<Blob> {
  const { canvas, draw } = await createCanvas(day, format);
  draw(RAIN_HOURS);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Obrázok sa nepodarilo vytvoriť."))),
      "image/png",
    ),
  );
}

/** Koľko hodín úhrnu ukazuje ktorá snímka videa. */
export function rainVideoHours(): number[] {
  return [
    ...Array.from({ length: HOLD_START }, () => 0),
    ...Array.from({ length: RAIN_HOURS * PER_HOUR }, (_, i) => (i + 1) / PER_HOUR),
    ...Array.from({ length: HOLD_END }, () => RAIN_HOURS),
  ];
}

export async function renderRainVideo(
  day: RainDay,
  format: VideoFormat,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<Blob> {
  const { encodeVideo } = await import("@/lib/map-video-encode");
  const { canvas, draw } = await createCanvas(day, format);
  const hours = rainVideoHours();
  let last = -1;
  return encodeVideo({
    canvas,
    count: hours.length,
    fps: FPS,
    signal,
    onProgress,
    draw: async (i) => {
      const hour = hours[i] ?? RAIN_HOURS;
      if (hour !== last) draw(hour);
      last = hour;
      // prehliadač medzitým obslúži tlačidlá
      if (i % 4 === 0) await new Promise((r) => setTimeout(r));
    },
  });
}
