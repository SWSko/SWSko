import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  drawCloudScape,
  drawHeader,
  drawFooter,
  loadImage,
  PALETTE,
  polygonsOf,
  makeProjection,
  viewFrame,
} from "@/lib/report-image";
import { drawMercatorImage, RADAR_REGION_BOUNDS } from "@/lib/radar-image";
import { colorAt, HEAT_SCALES } from "@/lib/heat";
import { DBZ_BANDS } from "@/lib/dbz-scale";
import {
  VIDEO_TITLES,
  videoDimensions,
  preferredVideoMime,
  type VideoFrame,
  type VideoFormat,
  type VideoRange,
} from "@/lib/map-video";
import { precipRangeLabel } from "@/lib/precip-range";

function checkAbort(signal: AbortSignal) {
  signal.throwIfAborted();
}
function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    checkAbort(signal);
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}
async function jsonGeo(url: string, signal: AbortSignal): Promise<FeatureCollection> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Mapový podklad sa nepodarilo načítať.");
  return res.json();
}
export type VideoRenderOptions = {
  range: VideoRange;
  format: VideoFormat;
  area: "sk" | "region";
  fps: number;
};

/** Prepare static background once, never read live map bounds or latest observations. */
export async function createVideoRenderer(options: VideoRenderOptions, signal: AbortSignal) {
  const { width, height } = videoDimensions(options.format);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Prehliadač nepodporuje kreslenie videa.");
  const base = document.createElement("canvas");
  base.width = width;
  base.height = height;
  const b = base.getContext("2d")!;
  const [geo, borders, logo] = await Promise.all([
    jsonGeo("/data/sk-districts.geojson", signal),
    options.area === "region" ? jsonGeo("/data/europe-borders.geojson?v=2", signal) : null,
    loadImage(logoAsset.url),
  ]);
  checkAbort(signal);
  if (!logo) throw new Error("Logo SWS sa nepodarilo načítať.");
  await drawCloudScape(b, width, height);
  const unit = width / 1200,
    h = height / unit;
  const box = { x: 48, y: 216, w: 1104, h: h - 480 };
  const project =
    options.area === "region"
      ? makeProjection(viewFrame(RADAR_REGION_BOUNDS), box)
      : makeProjection(geo, box);
  const outlines = (
    context: CanvasRenderingContext2D,
    collection: FeatureCollection,
    fill: boolean,
  ) => {
    for (const f of collection.features) {
      context.beginPath();
      for (const ring of polygonsOf(f)) {
        ring.forEach(([lon, lat], i) => {
          const [x, y] = project(lon!, lat!);
          if (i) context.lineTo(x, y);
          else context.moveTo(x, y);
        });
        context.closePath();
      }
      if (fill) {
        context.fillStyle = PALETTE.land;
        context.fill();
      }
      context.strokeStyle = fill ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.6)";
      context.lineWidth = fill ? 0.7 : 1.2;
      context.stroke();
    }
  };
  b.save();
  b.scale(unit, unit);
  b.fillStyle = "rgba(7,13,24,0.82)";
  b.fillRect(box.x, box.y, box.w, box.h);
  b.save();
  b.beginPath();
  b.rect(box.x, box.y, box.w, box.h);
  b.clip();
  outlines(b, geo, true);
  if (borders) outlines(b, borders, false);
  b.restore();
  b.fillStyle = PALETTE.accent;
  b.fillRect(48, 114, 6, 44);
  b.fillStyle = PALETTE.text;
  b.font = "900 40px system-ui, sans-serif";
  b.fillText(VIDEO_TITLES[options.range.kind], 70, 148);
  b.fillStyle = PALETTE.muted;
  b.font = "500 17px system-ui, sans-serif";
  b.fillText(precipRangeLabel(options.range), 70, 180);
  b.save();
  b.translate(0, h - 1200);
  drawFooter(b, "Dáta: SHMÚ");
  b.restore();
  const y = h - 225;
  if (options.range.kind === "radar") {
    const cell = box.w / DBZ_BANDS.length;
    DBZ_BANDS.forEach((band, i) => {
      b.fillStyle = band.color;
      b.fillRect(box.x + i * cell, y, cell, 16);
      b.fillStyle = PALETTE.text;
      b.font = "600 17px system-ui";
      b.fillText(band.dbz, box.x + i * cell + 8, y + 40);
    });
    b.fillStyle = PALETTE.muted;
    b.font = "500 17px system-ui";
    b.fillText("Odrazivosť (dBZ) · >60: extrémne jadro s rizikom veľkých krúp", 48, y + 68);
  } else if (options.range.kind === "direction") {
    b.fillStyle = PALETTE.text;
    b.font = "600 20px system-ui";
    b.fillText("Šípky ukazujú, kam vietor fúka · bezvetrie sa nezobrazuje", 48, y + 32);
  } else {
    const kind = options.range.kind === "gust" ? "wind" : options.range.kind;
    const stops = HEAT_SCALES[kind];
    const gradient = b.createLinearGradient(48, y, 1152, y);
    stops.forEach(([v, c]) =>
      gradient.addColorStop((v - stops[0]![0]) / (stops.at(-1)![0] - stops[0]![0]), c),
    );
    b.fillStyle = gradient;
    b.fillRect(48, y, 1104, 16);
    b.fillStyle = PALETTE.text;
    b.font = "600 17px system-ui";
    stops.forEach(([v]) =>
      b.fillText(
        String(v),
        48 + ((v - stops[0]![0]) / (stops.at(-1)![0] - stops[0]![0])) * 1060,
        y + 42,
      ),
    );
    b.fillStyle = PALETTE.muted;
    b.font = "500 17px system-ui";
    b.fillText(
      options.range.kind === "temp"
        ? "Teplota vzduchu (°C)"
        : options.range.kind === "gust"
          ? "Nárazy vetra (km/h)"
          : options.range.kind === "pressureTrend"
            ? "Zmena tlaku na hladine mora (hPa / 1 h)"
            : "Tlak prepočítaný na hladinu mora (hPa)",
      48,
      y + 70,
    );
  }
  b.restore();
  return {
    canvas,
    draw: async (frame: VideoFrame): Promise<boolean> => {
      checkAbort(signal);
      let image: HTMLImageElement | null = null;
      if (frame.file) {
        const response = await fetch(
          `/api/public/radar/shmu/image?f=${encodeURIComponent(frame.file)}`,
          { signal },
        );
        if (!response.ok)
          throw new Error("Radarový snímok sa nepodarilo načítať. Skúste prípravu znova.");
        const blob = await response.blob(),
          url = URL.createObjectURL(blob);
        try {
          image = await loadImage(url);
        } finally {
          URL.revokeObjectURL(url);
        }
        if (!image) throw new Error("Radarový snímok sa nepodarilo dekódovať.");
      }
      checkAbort(signal);
      ctx.drawImage(base, 0, 0);
      ctx.save();
      ctx.scale(unit, unit);
      drawHeader(
        ctx,
        logo,
        options.area === "region"
          ? "Slovensko a okolie · minulé merania"
          : "Slovensko · minulé merania",
        new Date(frame.time),
        "Čas merania (SR)",
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      if (image) {
        ctx.globalAlpha = 0.9;
        drawMercatorImage(ctx, image, project);
        ctx.globalAlpha = 1;
        outlines(ctx, geo, false);
        if (borders) outlines(ctx, borders, false);
      }
      const drawn: [number, number][] = [];
      for (const p of frame.points) {
        const [x, y] = project(p.lon, p.lat);
        if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) continue;
        if (options.range.kind === "direction") {
          const angle = ((p.value + 180) * Math.PI) / 180;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);
          ctx.strokeStyle = PALETTE.text;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, 12);
          ctx.lineTo(0, -12);
          ctx.lineTo(-5, -5);
          ctx.moveTo(0, -12);
          ctx.lineTo(5, -5);
          ctx.stroke();
          ctx.restore();
        } else {
          const kind =
            options.range.kind === "gust"
              ? "wind"
              : options.range.kind === "radar"
                ? "temp"
                : options.range.kind;
          const [r, g, b] = colorAt(HEAT_SCALES[kind], p.value);
          const color = `rgb(${r},${g},${b})`;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
          if (drawn.some(([a, b]) => Math.abs(a - x) < 36 && Math.abs(b - y) < 22)) continue;
          drawn.push([x, y]);
          ctx.font = "800 20px system-ui";
          ctx.textAlign = "center";
          ctx.lineWidth = 4;
          ctx.strokeStyle = PALETTE.bg;
          const label =
            options.range.kind === "temp" || options.range.kind === "pressureTrend"
              ? p.value.toFixed(1)
              : String(Math.round(p.value));
          ctx.strokeText(label, x, y - 7);
          ctx.fillText(label, x, y - 7);
          ctx.textAlign = "left";
        }
      }
      ctx.restore();
      const hasData = options.range.kind === "radar" ? !!frame.file : frame.points.length > 0;
      ctx.fillStyle = hasData ? PALETTE.muted : "#fbbf24";
      ctx.font = "600 19px system-ui";
      ctx.fillText(
        hasData
          ? options.range.kind === "radar"
            ? `Radar SHMÚ · ${options.range.product === "zmax" ? "maximum" : "CAPPI 2 km"} · krok 10 min`
            : `${frame.points.length} staníc SHMÚ · chýbajúce merania nie sú doplnené`
          : "Pre tento čas nie sú dostupné merania",
        48,
        box.y + box.h + 36,
      );
      if (options.area === "region" && options.range.kind !== "radar") {
        ctx.fillStyle = PALETTE.subtle;
        ctx.font = "500 16px system-ui";
        ctx.fillText("Výrez okolia · staničné merania iba zo Slovenska", 48, box.y + box.h + 62);
      }
      ctx.restore();
      return hasData;
    },
  };
}

/** Record explicit frames; data, bounds and timestamps are frozen before recording. */
export async function recordMapVideo(
  frames: VideoFrame[],
  options: VideoRenderOptions,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
) {
  const mime = preferredVideoMime(
    (m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
  );
  if (!mime) throw new Error("Tento prehliadač nepodporuje MP4 ani WebM. Skúste aktuálny Chrome.");
  if (!frames.length) throw new Error("Pre obdobie nie sú dostupné snímky.");
  const renderer = await createVideoRenderer(options, signal);
  await renderer.draw(frames[0]!);
  const stream = renderer.canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  const completed = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => reject(new Error("Kódovanie videa zlyhalo."));
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
  });
  // Attach a rejection handler immediately even if the recorder fails during frame preparation.
  void completed.catch(() => {});
  try {
    recorder.start(1000);
    for (let i = 0; i < frames.length; i++) {
      checkAbort(signal);
      if (i) {
        // Do not record the previous frame while an upstream image is still loading.
        recorder.pause();
        await renderer.draw(frames[i]!);
        checkAbort(signal);
        recorder.resume();
      }
      track.requestFrame();
      await pause(1000 / options.fps, signal);
      onProgress(i + 1, frames.length);
    }
    recorder.stop();
    const blob = await completed;
    checkAbort(signal);
    if (!blob.size) throw new Error("Prehliadač vytvoril prázdne video.");
    return { blob, extension: blob.type.startsWith("video/mp4") ? "mp4" : "webm" };
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    for (const track of stream.getTracks()) track.stop();
    renderer.canvas.width = 1;
    renderer.canvas.height = 1;
  }
}
