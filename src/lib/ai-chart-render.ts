/** Obrázok grafu z meraní v štýle SWS (canvas, len v prehliadači). */
import {
  AI_CHART_VARIABLES,
  buildChartSeries,
  niceTicks,
  seriesStats,
  type AiChartRow,
  type AiChartSpec,
  type ChartSeries,
} from "@/lib/ai-chart";

export type AiChartFormat = "original" | "fb" | "story";

const SIZE: Record<AiChartFormat, { W: number; H: number; k: number }> = {
  original: { W: 1600, H: 900, k: 1 },
  fb: { W: 1200, H: 1200, k: 1.05 },
  story: { W: 1080, H: 1920, k: 1.2 },
};

const HOUR = 3_600_000;
const TZ = "Europe/Bratislava";
const hm = new Intl.DateTimeFormat("sk-SK", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false });
const dm = new Intl.DateTimeFormat("sk-SK", { timeZone: TZ, day: "numeric", month: "numeric" });

const fmtTime = (t: number) => hm.format(t);
const fmtDay = (t: number) => dm.format(t).replace(/\s/g, " ");
const fmtFull = (t: number) => `${fmtDay(t)} ${fmtTime(t)}`;
const localHour = (t: number) => Number(hourOf.format(t)) % 24;

export function fmtValue(v: number, digits = 1): string {
  return v
    .toLocaleString("sk-SK", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace("-", "−");
}

function font(px: number, bold = false) {
  return `${bold ? "bold " : ""}${Math.round(px)}px system-ui, sans-serif`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  px: number,
  maxW: number,
  bold = false,
) {
  let s = px;
  ctx.font = font(s, bold);
  while (ctx.measureText(text).width > maxW && s > 12) ctx.font = font(--s, bold);
}

/** Krok popisov osi X v hodinách podľa dĺžky obdobia. */
export function timeStepHours(hours: number, maxLabels: number): number {
  return [1, 2, 3, 6, 12, 24].find((s) => hours / s <= maxLabels) ?? 24;
}

type Draw = { spec: AiChartSpec; series: ChartSeries[]; start: number; end: number };

export function prepareAiChart(
  spec: AiChartSpec,
  rows: Record<number, AiChartRow[]>,
  endIso: string,
): Draw {
  const end = Date.parse(endIso);
  return { spec, series: buildChartSeries(spec, rows, end), start: end - spec.hours * HOUR, end };
}

export function hasChartData(d: Draw): boolean {
  return d.series.some((s) => s.points.length > 0);
}

export async function renderAiChart(
  d: Draw,
  format: AiChartFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const { W, H, k } = SIZE[format];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const v = AI_CHART_VARIABLES[d.spec.variable];
  const pad = 44 * k;
  const isBar = v.kind === "bar";
  const multi = d.spec.stations.length > 1;
  // pri dlhšom období aj dátum (24 h zasahuje do dvoch dní)
  const when = d.spec.hours > 12 ? fmtFull : fmtTime;

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // hlavička
  const story = format === "story";
  let y = (story ? 120 : 62) * k;
  ctx.fillStyle = "#ffffff";
  fitText(ctx, d.spec.title, (story ? 40 : 34) * k, W - 2 * pad, true);
  ctx.fillText(d.spec.title, pad, y);
  y += 34 * k;
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font(18 * k);
  const sub = `${d.spec.stations.map((s) => s.name).join(", ")} · ${fmtFull(d.start)} – ${fmtFull(d.end)} · ${v.unit}`;
  fitText(ctx, sub, 18 * k, W - 2 * pad);
  ctx.fillText(sub, pad, y);
  y += 26 * k;

  // karty: maximum, minimum, posledná hodnota (alebo úhrn) pre každý rad
  const cards = d.series
    .map((s) => ({ s, st: seriesStats(s.points) }))
    .filter(
      (x): x is { s: ChartSeries; st: NonNullable<ReturnType<typeof seriesStats>> } => x.st != null,
    );
  const cardH = 74 * k;
  const perRow = format === "original" ? Math.min(cards.length, 4) : 1;
  const gap = 14 * k;
  const cardW = perRow ? (W - 2 * pad - gap * (perRow - 1)) / perRow : 0;
  cards.forEach(({ s, st }, i) => {
    const cx = pad + (i % perRow) * (cardW + gap);
    const cy = y + Math.floor(i / perRow) * (cardH + gap);
    ctx.fillStyle = "#111a2e";
    roundRect(ctx, cx, cy, cardW, cardH, 12 * k);
    ctx.fill();
    ctx.fillStyle = s.color;
    ctx.fillRect(cx, cy + 12 * k, 5 * k, cardH - 24 * k);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = font(15 * k, true);
    ctx.fillText(s.label, cx + 18 * k, cy + 27 * k);
    const parts = isBar
      ? [
          `úhrn ${fmtValue(st.sum)} mm`,
          `max ${fmtValue(st.max.v)} mm/h (${when(st.max.t - HOUR)}–${fmtTime(st.max.t)})`,
        ]
      : [
          `max ${fmtValue(st.max.v)} ${v.unit} (${when(st.max.t)})`,
          `min ${fmtValue(st.min.v)} ${v.unit} (${when(st.min.t)})`,
          `posledná ${fmtValue(st.last.v)} ${v.unit}`,
        ];
    ctx.fillStyle = "#ffffff";
    fitText(ctx, parts.join("   ·   "), 19 * k, cardW - 36 * k, true);
    ctx.fillText(parts.join("   ·   "), cx + 18 * k, cy + 58 * k);
  });
  const cardRows = perRow ? Math.ceil(cards.length / perRow) : 0;
  y += cardRows * (cardH + gap) + 10 * k;

  // plocha grafu
  const ftr = (story ? 150 : 56) * k;
  const box = { x: pad, y, w: W - 2 * pad, h: H - ftr - y };
  ctx.fillStyle = "#111a2e";
  roundRect(ctx, box.x, box.y, box.w, box.h, 16 * k);
  ctx.fill();

  const all = d.series.flatMap((s) => s.points.map((p) => p.v));
  if (!all.length) {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = font(24 * k);
    ctx.textAlign = "center";
    ctx.fillText("Za zvolené obdobie nie sú merania.", box.x + box.w / 2, box.y + box.h / 2);
    ctx.textAlign = "left";
  } else {
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    const nonNeg = isBar || ["snow", "wind", "gust", "humidity"].includes(d.spec.variable);
    if (nonNeg && d.spec.variable !== "humidity") lo = Math.min(0, lo);
    const span = hi - lo || 1;
    if (!isBar) {
      lo -= span * 0.08;
      hi += span * 0.12;
    } else hi += span * 0.15;
    if (nonNeg) lo = Math.max(0, lo);
    if (d.spec.variable === "humidity") hi = Math.min(100, hi);
    const ticks = niceTicks(lo, hi, story ? 8 : 6);
    const yMin = ticks[0]!;
    const yMax = ticks[ticks.length - 1]!;
    ctx.font = font(15 * k);
    const labW = Math.max(
      ...ticks.map((t) => ctx.measureText(fmtValue(t, Number.isInteger(t) ? 0 : 1)).width),
    );
    const plot = {
      x: box.x + labW + 30 * k,
      y: box.y + 26 * k,
      w: box.w - labW - 30 * k - 28 * k,
      h: box.h - 26 * k - 52 * k,
    };
    const X = (t: number) => plot.x + ((t - d.start) / (d.end - d.start)) * plot.w;
    const Y = (val: number) => plot.y + plot.h - ((val - yMin) / (yMax - yMin)) * plot.h;

    // mriežka a os Y
    ctx.lineWidth = 1;
    ctx.textAlign = "right";
    for (const t of ticks) {
      const yy = Math.round(Y(t)) + 0.5;
      ctx.strokeStyle =
        t === 0 && (d.spec.variable === "temp" || d.spec.variable === "dew")
          ? "#64748b"
          : "#1f2a40";
      ctx.lineWidth = t === 0 ? 2 * k : 1;
      ctx.beginPath();
      ctx.moveTo(plot.x, yy);
      ctx.lineTo(plot.x + plot.w, yy);
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(fmtValue(t, Number.isInteger(t) ? 0 : 1), plot.x - 12 * k, yy + 5 * k);
    }
    // os X: celé miestne hodiny, pri polnoci aj dátum
    const step = timeStepHours(d.spec.hours, story ? 6 : format === "fb" ? 8 : 12);
    ctx.textAlign = "center";
    for (let t = Math.ceil(d.start / HOUR) * HOUR; t <= d.end; t += HOUR) {
      const h = localHour(t);
      if (h % step !== 0) continue;
      const xx = Math.round(X(t)) + 0.5;
      ctx.strokeStyle = h === 0 ? "#334155" : "#1a2438";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xx, plot.y);
      ctx.lineTo(xx, plot.y + plot.h);
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.font = font(15 * k, h === 0);
      ctx.fillText(h === 0 ? fmtDay(t) : fmtTime(t), xx, plot.y + plot.h + 26 * k);
    }

    // rady
    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, plot.y - 4 * k, plot.w, plot.h + 8 * k);
    ctx.clip();
    if (isBar) {
      const n = d.series.length;
      const slot = (plot.w / d.spec.hours) * 0.8;
      const bw = slot / n;
      d.series.forEach((s, i) => {
        ctx.fillStyle = s.color;
        for (const p of s.points) {
          const x0 = X(p.t - HOUR) + (plot.w / d.spec.hours) * 0.1 + i * bw;
          ctx.fillRect(x0, Y(p.v), Math.max(1, bw - 1), Y(yMin) - Y(p.v));
        }
      });
    } else {
      const gapMs = 100 * 60_000;
      for (const s of d.series) {
        if (!s.points.length) continue;
        // jemná výplň pod čiarou pri jednom rade
        if (d.series.length === 1) {
          const g = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
          g.addColorStop(0, `${s.color}55`);
          g.addColorStop(1, `${s.color}00`);
          ctx.fillStyle = g;
          ctx.beginPath();
          let open = false;
          let first = s.points[0]!;
          let prev = first;
          const close = () => {
            ctx.lineTo(X(prev.t), plot.y + plot.h);
            ctx.lineTo(X(first.t), plot.y + plot.h);
            ctx.closePath();
          };
          for (const p of s.points) {
            if (open && p.t - prev.t > gapMs) {
              close();
              open = false;
            }
            if (!open) {
              first = p;
              ctx.moveTo(X(p.t), Y(p.v));
              open = true;
            } else ctx.lineTo(X(p.t), Y(p.v));
            prev = p;
          }
          close();
          ctx.fill();
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.5 * k;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.setLineDash(s.dashed ? [10 * k, 8 * k] : []);
        ctx.beginPath();
        let prev: (typeof s.points)[number] | null = null;
        for (const p of s.points) {
          if (!prev || p.t - prev.t > gapMs) ctx.moveTo(X(p.t), Y(p.v));
          else ctx.lineTo(X(p.t), Y(p.v));
          prev = p;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();

    // značky maxima a minima (pri najviac dvoch radoch)
    if (!isBar && d.spec.stations.length <= 2) {
      // pri vetre len nárazy (priemer a nárazy by sa prekrývali)
      const marked = d.spec.variable === "wind" ? d.series.filter((_, i) => i % 2 === 1) : d.series;
      for (const s of marked) {
        const st = seriesStats(s.points);
        if (!st) continue;
        const marks = st.max.t === st.min.t ? [st.max] : [st.max, st.min];
        marks.forEach((p) => {
          const isMax = p === st.max;
          const x = X(p.t);
          const yy = Y(p.v);
          ctx.fillStyle = "#0b1220";
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 3 * k;
          ctx.beginPath();
          ctx.arc(x, yy, 7 * k, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          const label = `${fmtValue(p.v)} ${v.unit}`;
          ctx.font = font(16 * k, true);
          const tw = ctx.measureText(label).width + 16 * k;
          const bx = Math.min(Math.max(x - tw / 2, plot.x), plot.x + plot.w - tw);
          const by = isMax ? yy - 40 * k : yy + 14 * k;
          ctx.fillStyle = "rgba(11,18,32,0.88)";
          roundRect(ctx, bx, by, tw, 26 * k, 6 * k);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.fillText(label, bx + tw / 2, by + 19 * k);
        });
      }
    }
    ctx.textAlign = "left";
  }

  // päta
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(14 * k);
  const by = story ? H - 70 * k : H - 20 * k;
  const src =
    multi || d.series.length > 1
      ? "Zdroj: merania SHMÚ · farby podľa kariet hore"
      : "Zdroj: merania SHMÚ";
  ctx.fillText(src, pad, by);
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

export function aiChartFilename(spec: AiChartSpec, format: AiChartFormat, end: string): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const st = spec.stations.map((s) => slug(s.name)).join("-");
  return `sws-${slug(AI_CHART_VARIABLES[spec.variable].short)}-${st}-${spec.hours}h-${end.slice(0, 13).replace(/[-T:]/g, "")}-${format}.png`;
}
