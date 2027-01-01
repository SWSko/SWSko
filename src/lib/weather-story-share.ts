import logoAsset from "@/assets/logo.png.asset.json";
import { loadGeo } from "@/lib/geo-cache";
import { videoDimensions, type VideoFormat } from "@/lib/map-video";
import {
  drawCloudScape,
  drawWrapped,
  loadImage,
  makeProjection,
  PALETTE,
  polygonsOf,
  roundRect,
} from "@/lib/report-image";
import { STORY_RADAR, storyRadarPixels } from "@/lib/story-radar";
import {
  barColor,
  barHeights,
  momentAt,
  spreadLabels,
  STORY_BARS,
  storyLegend,
  storyPeriod,
  storyTime,
  storyView,
  type StoryData,
} from "@/lib/weather-story";

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
const M = 56;
/** rýchlosť prehrávania a podržanie prvej a záverečnej snímky (v snímkach) */
export const STORY_FPS = 6;
const HOLD_START = 6;
const HOLD_END = 20;

export type ShareStory = { title: string; lead: string; data: StoryData };

/** Poradie snímok videa: krátke zastavenie na začiatku, na konci zhrnutie. */
export function storyVideoFrames(count: number): (number | null)[] {
  return [
    ...Array.from({ length: HOLD_START }, () => 0),
    ...Array.from({ length: count }, (_, i) => i),
    ...Array.from({ length: HOLD_END }, () => null),
  ];
}

/** Rozloženie podľa formátu. Pri Story prekrýva horný a dolný okraj rozhranie Instagramu. */
function layout(format: VideoFormat) {
  return format === "fb"
    ? {
        brand: 62,
        period: 112,
        title: 172,
        titleSize: 54,
        nums: 234,
        cols: 4,
        map: 306,
        mapH: 458,
        caption: 838,
        chart: 884,
        chartH: 84,
        foot: 1040,
      }
    : {
        brand: 300,
        period: 388,
        title: 462,
        titleSize: 68,
        nums: 550,
        cols: 2,
        map: 776,
        mapH: 500,
        caption: 1354,
        chart: 1420,
        chartH: 110,
        foot: 1610,
      };
}

async function createStoryCanvas({ title, data }: ShareStory, format: VideoFormat) {
  const { width, height } = videoDimensions(format);
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Prehliadač nepodporuje kreslenie obrázkov.");
    return [c, ctx] as const;
  };
  const [canvas, ctx] = layer();
  const [base, b] = layer();
  const [geo, logo] = await Promise.all([loadGeo(), loadImage(logoAsset.url)]);
  const L = layout(format);
  const box = { x: 24, y: L.map, w: width - 48, h: L.mapH };
  const project = makeProjection(geo, box);
  const districts = geo.features.map((f) => {
    const path = new Path2D();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [x, y] = project(lon!, lat!);
        if (i) path.lineTo(x, y);
        else path.moveTo(x, y);
      });
      path.closePath();
    }
    return { name: String(f.properties?.["name"] ?? ""), path };
  });
  const land = new Path2D();
  for (const d of districts) land.addPath(d.path);

  /* ---- nemenný podklad ---- */
  await drawCloudScape(b, width, height);
  b.textBaseline = "alphabetic";
  const text = (
    c: CanvasRenderingContext2D,
    value: string,
    x: number,
    y: number,
    font: string,
    color: string = PALETTE.text,
  ) => {
    c.font = `${font} ${FONT}`;
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  /** zmenší písmo, kým sa text nezmestí */
  const fit = (value: string, size: number, weight: number, max: number) => {
    let s = size;
    do b.font = `${weight} ${s}px ${FONT}`;
    while (b.measureText(value).width > max && (s -= 2) > 18);
    return `${weight} ${s}px`;
  };
  if (logo) {
    b.save();
    roundRect(b, M, L.brand - 36, 48, 48, 11);
    b.clip();
    b.drawImage(logo, M, L.brand - 36, 48, 48);
    b.restore();
  }
  text(b, "Severe Weather Slovakia", M + 62, L.brand - 2, "700 26px");
  b.textAlign = "right";
  text(b, "swsko.sk", width - M, L.brand - 2, "700 26px", PALETTE.accent);
  b.textAlign = "left";
  const period = storyPeriod(data);
  text(b, period[0]!.toUpperCase() + period.slice(1), M, L.period, "500 25px", PALETTE.muted);
  text(b, title, M, L.title, fit(title, L.titleSize, 800, width - 2 * M));
  const colW = (width - 2 * M) / L.cols;
  data.nums.forEach((n, i) => {
    const x = M + (i % L.cols) * colW;
    const y = L.nums + Math.floor(i / L.cols) * (format === "fb" ? 100 : 118);
    const big = format === "fb" ? 36 : 46;
    text(b, n.value, x, y, `800 ${big}px`);
    const w = b.measureText(n.value).width;
    text(b, n.unit, x + w + 8, y, "600 22px");
    const small = format === "fb" ? 20 : 26;
    b.font = `500 ${small}px ${FONT}`;
    b.fillStyle = PALETTE.muted;
    drawWrapped(b, n.label, x, y + small + 9, colW - 16, small + 4, 2);
  });
  text(
    b,
    `Zdroj: SHMÚ${data.kind === "storm" ? ", Blitzortung.org" : ""}`,
    M,
    L.foot,
    "500 22px",
    PALETTE.muted,
  );
  b.textAlign = "right";
  text(b, "Celý príbeh na swsko.sk/pribehy", width - M, L.foot, "600 23px", PALETTE.text);
  b.textAlign = "left";

  const heights = barHeights(data);
  const barW = (width - 2 * M) / heights.length;
  const radarCanvas = document.createElement("canvas");
  radarCanvas.width = STORY_RADAR.cols;
  radarCanvas.height = STORY_RADAR.rows;
  const [rx, ry] = project(STORY_RADAR.west, STORY_RADAR.north);
  const [rx2, ry2] = project(STORY_RADAR.east, STORY_RADAR.south);

  const draw = (frame: number | null) => {
    const view = storyView(data, frame);
    ctx.drawImage(base, 0, 0);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#21314a";
    ctx.fill(land);
    ctx.globalAlpha = data.kind === "temp" ? 0.72 : 0.5;
    for (const d of districts) {
      const fill = view.fills[d.name];
      if (!fill) continue;
      ctx.fillStyle = fill;
      ctx.fill(d.path);
    }
    ctx.globalAlpha = 1;
    if (view.radar) {
      radarCanvas
        .getContext("2d")!
        .putImageData(
          new ImageData(storyRadarPixels(view.radar), radarCanvas.width, radarCanvas.height),
          0,
          0,
        );
      ctx.save();
      ctx.clip(land);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(radarCanvas, rx, ry, rx2 - rx, ry2 - ry);
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(190, 208, 235, 0.32)";
    ctx.lineWidth = 1;
    for (const d of districts) ctx.stroke(d.path);

    for (const [lat, lon] of view.strikes) {
      const [x, y] = project(lon, lat);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#fff7c2";
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    const dots = view.dots.map((d) => {
      const [x, y] = project(d.lon, d.lat);
      return { ...d, x, y };
    });
    // najsilnejšie stanice sa kreslia navrch
    for (const d of [...dots].reverse()) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.strong ? 8 : 3, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
      if (!d.strong) continue;
      ctx.strokeStyle = "#0b1422";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.font = `800 25px ${FONT}`;
    for (const d of spreadLabels(
      dots.filter((d) => d.strong),
      { x: 62, y: 38 },
      data.kind === "temp" ? 34 : 22,
    )) {
      ctx.strokeStyle = "#0b1422";
      ctx.lineWidth = 6;
      ctx.strokeText(d.text, d.x, d.y - 13);
      ctx.fillStyle = "#fff";
      ctx.fillText(d.text, d.x, d.y - 13);
    }
    ctx.textAlign = "left";

    // čas a stav; pri zhrnutí namiesto času legenda
    const lx = M;
    if (frame != null) {
      text(ctx, storyTime(data, data.times[frame]!), lx, L.caption - 6, "800 44px");
      const w = ctx.measureText(storyTime(data, data.times[frame]!)).width;
      const m = data.moments[momentAt(data, frame)];
      const x = lx + w + 24;
      if (m) {
        text(ctx, `${m.title}, ${storyTime(data, m.at)}`, x, L.caption - 24, "700 24px");
        ctx.font = `500 21px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        drawWrapped(ctx, m.text, x, L.caption + 4, width - M - x, 24, 1);
      } else text(ctx, view.note, x, L.caption - 10, "500 22px", PALETTE.muted);
    } else {
      let x = lx;
      for (const l of storyLegend(data.kind)) {
        ctx.fillStyle = l.color;
        roundRect(ctx, x, L.caption - 26, 18, 18, 4);
        ctx.fill();
        text(ctx, l.label, x + 26, L.caption - 10, "500 22px", PALETTE.text);
        x += 26 + ctx.measureText(l.label).width + 24;
      }
      if (data.kind === "temp") {
        ctx.textAlign = "right";
        text(ctx, view.note, width - M, L.caption - 10, "500 22px", PALETTE.muted);
        ctx.textAlign = "left";
      }
    }

    heights.forEach((h, i) => {
      ctx.globalAlpha = frame == null || i === frame ? 1 : i < frame ? 0.65 : 0.22;
      ctx.fillStyle = barColor(data.kind, data.series[i]!);
      const bh = h * L.chartH;
      ctx.fillRect(M + i * barW + 1, L.chart + L.chartH - bh, Math.max(1, barW - 2), bh);
    });
    ctx.globalAlpha = 1;
    const ay = L.chart + L.chartH + 26;
    text(ctx, storyTime(data, data.from), M, ay, "500 21px", PALETTE.muted);
    ctx.textAlign = "center";
    text(ctx, STORY_BARS[data.kind], width / 2, ay, "500 21px", PALETTE.muted);
    ctx.textAlign = "right";
    text(ctx, storyTime(data, data.to), width - M, ay, "500 21px", PALETTE.muted);
    ctx.textAlign = "left";
  };
  return { canvas, draw };
}

/** Obrázok so zhrnutím: FB 1080 × 1080 alebo Story 1080 × 1920. */
export async function renderStoryImage(
  story: ShareStory,
  format: VideoFormat,
  type: "image/png" | "image/jpeg" = "image/png",
): Promise<Blob> {
  const { canvas, draw } = await createStoryCanvas(story, format);
  draw(null);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Obrázok sa nepodarilo vytvoriť."))),
      type,
      0.9,
    ),
  );
}

/** Video bez zvuku: priebeh udalosti a na konci zhrnutie. */
export async function renderStoryVideo(
  story: ShareStory,
  format: VideoFormat,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
): Promise<Blob> {
  const { encodeVideo } = await import("@/lib/map-video-encode");
  const { canvas, draw } = await createStoryCanvas(story, format);
  const frames = storyVideoFrames(story.data.times.length);
  let last: number | null | undefined;
  return encodeVideo({
    canvas,
    count: frames.length,
    fps: STORY_FPS,
    signal,
    onProgress,
    draw: async (i) => {
      const frame = frames[i] ?? null;
      if (frame !== last) draw(frame);
      last = frame;
      // prehliadač medzitým obslúži tlačidlá
      if (i % 8 === 0) await new Promise((r) => setTimeout(r));
    },
  });
}
