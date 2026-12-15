/** Obrázok z meraní v štýle SWS (canvas, len v prehliadači): časové grafy, rebríček a mapa SR. */
import type { FeatureCollection } from "geojson";
import {
  AI_CHART_VARIABLES,
  buildChartSeries,
  isStationsKind,
  niceTicks,
  rankStations,
  seriesStats,
  statLabel,
  type AiChartRow,
  type AiChartSpec,
  type AiChartVariable,
  type ChartSeries,
  type SeriesStats,
  type StationValue,
} from "@/lib/ai-chart";
import { isMountainStation } from "@/lib/shmu-stations";
import { drawBaseMap, PALETTE } from "@/lib/report-image";
import { tempColor } from "@/lib/temperature-image";
import { beaufortColor } from "@/lib/wind-hour-common";
import { precipColor } from "@/lib/precip-bands";
import { snowColor } from "@/lib/snow";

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

export function font(px: number, bold = false) {
  return `${bold ? "bold " : ""}${Math.round(px)}px system-ui, sans-serif`;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function fitText(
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

/** Farba hodnoty podľa veličiny (rovnaké stupnice ako na mapách webu). */
export function valueColor(v: AiChartVariable, x: number): string {
  switch (v) {
    case "temp":
    case "dew":
      return tempColor(x);
    case "wind":
    case "gust":
      return beaufortColor(x);
    case "rain":
      return x <= 0 ? "#64748b" : precipColor(x);
    case "snow":
      return snowColor(x);
    case "humidity":
      return x >= 90 ? "#38bdf8" : x >= 70 ? "#22d3ee" : x >= 50 ? "#34d399" : "#fbbf24";
    case "pressure":
      return "#a5b4fc";
  }
}

export type AiChartDraw = {
  spec: AiChartSpec;
  start: number;
  end: number;
  series: ChartSeries[];
  values: StationValue[];
};

export function prepareSeriesChart(
  spec: AiChartSpec,
  rows: Record<number, AiChartRow[]>,
  endIso: string,
): AiChartDraw {
  const end = Date.parse(endIso);
  return {
    spec,
    series: buildChartSeries(spec, rows, end),
    values: [],
    start: end - spec.hours * HOUR,
    end,
  };
}

export function prepareStationsChart(
  spec: AiChartSpec,
  values: StationValue[],
  endIso: string,
): AiChartDraw {
  const end = Date.parse(endIso);
  const kept = spec.options.noMountains ? values.filter((s) => !isMountainStation(s.name)) : values;
  return { spec, series: [], values: kept, start: end - spec.hours * HOUR, end };
}

export function hasChartData(d: AiChartDraw): boolean {
  return isStationsKind(d.spec.kind)
    ? d.values.length > 0
    : d.series.some((s) => s.points.length > 0);
}

let geoCache: Promise<FeatureCollection> | null = null;
function loadSkGeo(): Promise<FeatureCollection> {
  geoCache ??= fetch("/data/sk-districts.geojson").then((r) => {
    if (!r.ok) throw new Error("Mapu Slovenska sa nepodarilo načítať.");
    return r.json() as Promise<FeatureCollection>;
  });
  geoCache.catch(() => {
    geoCache = null;
  });
  return geoCache;
}

type Ctx = {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  k: number;
  pad: number;
  format: AiChartFormat;
  d: AiChartDraw;
};

export async function renderAiChart(
  d: AiChartDraw,
  format: AiChartFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const { W, H, k } = SIZE[format];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const g: Ctx = { ctx, W, H, k, pad: 44 * k, format, d };

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  const top = drawHeader(g);
  const ftr = (format === "story" ? 150 : 56) * k;
  const area = { x: g.pad, y: top, w: W - 2 * g.pad, h: H - ftr - top };
  if (d.spec.kind === "ranking") drawRanking(g, area);
  else if (d.spec.kind === "map") await drawMap(g, area);
  else drawTimeChart(g, area);
  drawFooter(g);

  const blob = await new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Obrázok sa nepodarilo vytvoriť."))), "image/png"),
  );
  return { dataUrl: c.toDataURL("image/png"), blob };
}

/** Nadpis a podnadpis; vracia y, kde začína obsah. */
function drawHeader(g: Ctx): number {
  const { ctx, W, k, pad, format, d } = g;
  const story = format === "story";
  let y = (story ? 120 : 62) * k;
  ctx.fillStyle = "#ffffff";
  fitText(ctx, d.spec.title, (story ? 40 : 34) * k, W - 2 * pad, true);
  ctx.fillText(d.spec.title, pad, y);
  y += 34 * k;
  const v = AI_CHART_VARIABLES[d.spec.variable];
  const period = `${fmtFull(d.start)} – ${fmtFull(d.end)}`;
  const sub = isStationsKind(d.spec.kind)
    ? `Stanice SHMÚ${d.spec.options.noMountains ? " bez horských" : ""} · ${statLabel(d.spec.stat, d.spec.variable)} · ${d.spec.stat === "last" ? `stav k ${fmtFull(d.end)}` : period} · ${v.unit}`
    : `${d.spec.stations.map((s) => s.name).join(", ")} · ${period}`;
  ctx.fillStyle = "#cbd5e1";
  fitText(ctx, sub, 18 * k, W - 2 * pad);
  ctx.fillText(sub, pad, y);
  return y + 26 * k;
}

function drawFooter(g: Ctx) {
  const { ctx, W, H, k, pad, format } = g;
  const by = format === "story" ? H - 70 * k : H - 20 * k;
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(14 * k);
  ctx.textAlign = "left";
  ctx.fillText("Zdroj: merania SHMÚ", pad, by);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(17 * k, true);
  ctx.fillText("Severe Weather Slovakia · swsko.sk", W - pad, by);
  ctx.textAlign = "left";
}

function panel(g: Ctx, box: { x: number; y: number; w: number; h: number }) {
  g.ctx.fillStyle = "#111a2e";
  roundRect(g.ctx, box.x, box.y, box.w, box.h, 16 * g.k);
  g.ctx.fill();
}

function emptyNote(g: Ctx, box: { x: number; y: number; w: number; h: number }, text: string) {
  const { ctx, k } = g;
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font(24 * k);
  ctx.textAlign = "center";
  ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2);
  ctx.textAlign = "left";
}

// ---------------------------------------------------------------- časové grafy

type Box = { x: number; y: number; w: number; h: number };

function axisRange(series: ChartSeries[], variable: AiChartVariable, bars: boolean) {
  const all = series.flatMap((s) => s.points.map((p) => p.v));
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const nonNeg = ["snow", "wind", "gust", "humidity", "rain"].includes(variable);
  if (nonNeg && variable !== "humidity") lo = Math.min(0, lo);
  if (bars && variable !== "pressure") {
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
  }
  const span = hi - lo || 1;
  lo -= bars ? 0 : span * 0.08;
  hi += span * (bars ? 0.15 : 0.12);
  if (nonNeg) lo = Math.max(0, lo);
  if (variable === "humidity") hi = Math.min(100, hi);
  return { lo, hi };
}

function drawCards(g: Ctx, y: number, series: ChartSeries[]): number {
  const { ctx, W, k, pad, format, d } = g;
  const when = d.spec.hours > 12 ? fmtFull : fmtTime;
  const cards = series
    .map((s) => ({ s, st: seriesStats(s.points) }))
    .filter((x): x is { s: ChartSeries; st: SeriesStats } => x.st != null);
  if (!cards.length) return y;
  const cardH = 74 * k;
  const gap = 14 * k;
  const perRow = format === "original" ? Math.min(cards.length, 4) : 1;
  const cardW = (W - 2 * pad - gap * (perRow - 1)) / perRow;
  const comboVars = d.spec.kind === "combo" ? [d.spec.variable, d.spec.variable2!] : null;
  cards.forEach(({ s, st }, i) => {
    const variable = comboVars ? comboVars[s.axis ?? 0]! : d.spec.variable;
    const unit = AI_CHART_VARIABLES[variable].unit;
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
    const parts =
      variable === "rain"
        ? [
            `úhrn ${fmtValue(st.sum)} mm`,
            `max ${fmtValue(st.max.v)} mm/h (${when(st.max.t - HOUR)}–${fmtTime(st.max.t)})`,
          ]
        : [
            `max ${fmtValue(st.max.v)} ${unit} (${when(st.max.t)})`,
            `min ${fmtValue(st.min.v)} ${unit} (${when(st.min.t)})`,
            `posledná ${fmtValue(st.last.v)} ${unit}`,
          ];
    const text = parts.join("   ·   ");
    ctx.fillStyle = "#ffffff";
    fitText(ctx, text, 19 * k, cardW - 36 * k, true);
    ctx.fillText(text, cx + 18 * k, cy + 58 * k);
  });
  return y + Math.ceil(cards.length / perRow) * (cardH + gap) + 10 * k;
}

function drawTimeChart(g: Ctx, area: Box) {
  const { ctx, k, format, d } = g;
  const spec = d.spec;
  const series = d.series;
  const y0 = drawCards(g, area.y, series);
  const box = { x: area.x, y: y0, w: area.w, h: area.y + area.h - y0 };
  panel(g, box);
  if (!series.some((s) => s.points.length)) {
    emptyNote(g, box, "Za zvolené obdobie nie sú merania.");
    return;
  }

  const combo = spec.kind === "combo" && spec.variable2;
  const vars: AiChartVariable[] = combo ? [spec.variable, spec.variable2!] : [spec.variable];
  const axes = vars.map((variable, ai) => {
    const own = series.filter((s) => (s.axis ?? 0) === ai && s.points.length);
    const { lo, hi } = axisRange(own, variable, own.length > 0 && own.every((s) => s.bar));
    const ticks = niceTicks(lo, hi, format === "story" ? 8 : 6);
    return { variable, ticks, min: ticks[0]!, max: ticks[ticks.length - 1]! };
  });
  ctx.font = font(15 * k);
  const labW = (ai: number) =>
    Math.max(
      ...axes[ai]!.ticks.map(
        (t) => ctx.measureText(fmtValue(t, Number.isInteger(t) ? 0 : 1)).width,
      ),
    );
  const left = labW(0) + 30 * k;
  const right = combo ? labW(1) + 30 * k : 28 * k;
  const plot = {
    x: box.x + left,
    y: box.y + 40 * k,
    w: box.w - left - right,
    h: box.h - 40 * k - 52 * k,
  };
  const X = (t: number) => plot.x + ((t - d.start) / (d.end - d.start)) * plot.w;
  const Y = (ai: number, val: number) => {
    const a = axes[ai]!;
    return plot.y + plot.h - ((val - a.min) / (a.max - a.min)) * plot.h;
  };

  // jednotky nad osami
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(14 * k, true);
  ctx.textAlign = "right";
  ctx.fillText(AI_CHART_VARIABLES[vars[0]!].unit, plot.x - 12 * k, plot.y - 16 * k);
  if (combo) {
    ctx.textAlign = "left";
    ctx.fillText(AI_CHART_VARIABLES[vars[1]!].unit, plot.x + plot.w + 12 * k, plot.y - 16 * k);
  }

  // mriežka podľa ľavej osi, popisy oboch osí
  axes.forEach((a, ai) => {
    ctx.textAlign = ai === 0 ? "right" : "left";
    for (const t of a.ticks) {
      const yy = Math.round(Y(ai, t)) + 0.5;
      if (ai === 0) {
        const zero = t === 0 && (a.variable === "temp" || a.variable === "dew");
        ctx.strokeStyle = zero ? "#64748b" : "#1f2a40";
        ctx.lineWidth = zero ? 2 * k : 1;
        ctx.beginPath();
        ctx.moveTo(plot.x, yy);
        ctx.lineTo(plot.x + plot.w, yy);
        ctx.stroke();
      }
      ctx.fillStyle = "#94a3b8";
      ctx.font = font(15 * k);
      const label = fmtValue(t, Number.isInteger(t) ? 0 : 1);
      ctx.fillText(label, ai === 0 ? plot.x - 12 * k : plot.x + plot.w + 12 * k, yy + 5 * k);
    }
  });

  // os X: celé miestne hodiny, pri polnoci dátum
  const step = timeStepHours(spec.hours, format === "story" ? 6 : format === "fb" ? 8 : 12);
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
  ctx.textAlign = "left";

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y - 4 * k, plot.w, plot.h + 8 * k);
  ctx.clip();

  // stĺpce (najprv, aby čiary ostali navrchu)
  const barSeries = series.filter((s) => s.bar && s.points.length);
  const slot = plot.w / spec.hours;
  const bw = (slot * 0.8) / Math.max(1, barSeries.length);
  barSeries.forEach((s, i) => {
    const ai = s.axis ?? 0;
    const base = Y(ai, Math.max(axes[ai]!.min, Math.min(0, axes[ai]!.max)));
    ctx.fillStyle = s.color;
    ctx.globalAlpha = s.axis === 1 ? 0.75 : 1;
    for (const p of s.points) {
      const x0 = X(p.t - HOUR) + slot * 0.1 + i * bw;
      const yv = Y(ai, p.v);
      ctx.fillRect(x0, Math.min(yv, base), Math.max(1, bw - 1), Math.abs(base - yv));
    }
    ctx.globalAlpha = 1;
  });

  // čiary (pri plošnom grafe s výplňou)
  const gapMs = 100 * 60_000;
  const lines = series.filter((s) => !s.bar && s.points.length);
  const fillAll = spec.kind === "area";
  for (const s of lines) {
    const ai = s.axis ?? 0;
    if (fillAll || (lines.length === 1 && !combo)) {
      const grad = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
      grad.addColorStop(0, `${s.color}${fillAll ? "77" : "55"}`);
      grad.addColorStop(1, `${s.color}00`);
      ctx.fillStyle = grad;
      const bottom = plot.y + plot.h;
      ctx.beginPath();
      let first = s.points[0]!;
      let prev = first;
      let open = false;
      const close = () => {
        ctx.lineTo(X(prev.t), bottom);
        ctx.lineTo(X(first.t), bottom);
        ctx.closePath();
      };
      for (const p of s.points) {
        if (open && p.t - prev.t > gapMs) {
          close();
          open = false;
        }
        if (!open) {
          first = p;
          ctx.moveTo(X(p.t), Y(ai, p.v));
          open = true;
        } else ctx.lineTo(X(p.t), Y(ai, p.v));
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
    let prev: { t: number; v: number } | null = null;
    for (const p of s.points) {
      if (!prev || p.t - prev.t > gapMs) ctx.moveTo(X(p.t), Y(ai, p.v));
      else ctx.lineTo(X(p.t), Y(ai, p.v));
      prev = p;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // čísla nad stĺpcami
  if (spec.options.values) {
    ctx.font = font(13 * k, true);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e2e8f0";
    barSeries.forEach((s, i) => {
      const ai = s.axis ?? 0;
      const minGap = ctx.measureText("00,0").width + 4 * k;
      let lastX = -Infinity;
      for (const p of s.points) {
        const cx = X(p.t - HOUR) + slot * 0.1 + i * bw + bw / 2;
        if (cx - lastX < minGap || (p.v === 0 && s.points.length > 12)) continue;
        lastX = cx;
        const yv = Y(ai, p.v);
        ctx.fillText(fmtValue(p.v), cx, p.v >= 0 ? yv - 6 * k : yv + 16 * k);
      }
    });
    ctx.textAlign = "left";
  }

  // značky maxima a minima
  if (spec.options.markers && spec.stations.length <= 2) {
    const marked = lines.filter((s) =>
      spec.variable === "wind" && !combo ? s.dashed || s.label === "nárazy" : true,
    );
    for (const s of marked) {
      const st = seriesStats(s.points);
      if (!st) continue;
      const ai = s.axis ?? 0;
      const unit = AI_CHART_VARIABLES[vars[ai]!].unit;
      const marks = st.max.t === st.min.t ? [st.max] : [st.max, st.min];
      for (const p of marks) {
        const isMax = p === st.max;
        const x = X(p.t);
        const yy = Y(ai, p.v);
        ctx.fillStyle = "#0b1220";
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3 * k;
        ctx.beginPath();
        ctx.arc(x, yy, 7 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const label = `${fmtValue(p.v)} ${unit}`;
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
        ctx.textAlign = "left";
      }
    }
  }
}

// ---------------------------------------------------------------- rebríček

function drawRanking(g: Ctx, area: Box) {
  const { ctx, k, d } = g;
  const spec = d.spec;
  const ranked = rankStations(d.values, spec.stat).slice(0, spec.options.top);
  if (!ranked.length) {
    panel(g, area);
    emptyNote(g, area, "Za zvolené obdobie nie sú merania.");
    return;
  }
  const unit = AI_CHART_VARIABLES[spec.variable].unit;
  // riadky vyplnia plochu (najviac 100 px), panel sa zmenší na obsah
  const rowH = Math.min(100 * k, (area.h - 40 * k) / ranked.length);
  const box = { ...area, h: rowH * ranked.length + 40 * k };
  panel(g, box);
  const inner = { x: box.x + 24 * k, y: box.y + 20 * k, w: box.w - 48 * k, h: box.h - 40 * k };
  const fs = Math.max(13, Math.min(26 * k, rowH * 0.36));
  ctx.font = font(fs, true);
  const nameW = Math.min(
    inner.w * 0.38,
    Math.max(...ranked.map((s) => ctx.measureText(s.name).width)) + 12 * k,
  );
  const numW = ctx.measureText("00.").width + 10 * k;
  const valW = ctx.measureText(`−00,0 ${unit}`).width + 16 * k;
  const barX = inner.x + numW + nameW;
  const barMax = inner.w - numW - nameW - valW;
  const maxAbs = Math.max(...ranked.map((s) => Math.abs(s.value)), 0.1);
  const showTime = spec.stat === "max" || spec.stat === "min";

  ranked.forEach((s, i) => {
    const cy = inner.y + i * rowH + rowH / 2;
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(inner.x - 8 * k, cy - rowH / 2, inner.w + 16 * k, rowH);
    }
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#64748b";
    ctx.font = font(fs, true);
    ctx.fillText(`${i + 1}.`, inner.x, cy);
    ctx.fillStyle = "#e2e8f0";
    let name = s.name;
    while (ctx.measureText(name).width > nameW - 10 * k && name.length > 4)
      name = `${name.slice(0, -2)}…`;
    ctx.fillText(name, inner.x + numW, cy);
    const color = valueColor(spec.variable, s.value);
    const len = Math.max(4 * k, (Math.abs(s.value) / maxAbs) * barMax);
    const bh = Math.max(6, rowH * 0.56);
    ctx.fillStyle = color;
    roundRect(ctx, barX, cy - bh / 2, len, bh, Math.min(6 * k, bh / 2));
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${fmtValue(s.value)} ${unit}`, barX + len + 10 * k, cy);
    if (showTime && s.t != null && rowH >= 30) {
      const tt = fmtTime(s.t);
      ctx.font = font(fs * 0.7);
      const tw = ctx.measureText(tt).width;
      if (len > tw + 20 * k) {
        ctx.fillStyle = "rgba(11,18,32,0.75)";
        ctx.fillText(tt, barX + len - tw - 10 * k, cy);
      }
    }
    ctx.textBaseline = "alphabetic";
  });
}

// ---------------------------------------------------------------- mapa

async function drawMap(g: Ctx, area: Box) {
  const { ctx, k, format, d } = g;
  const spec = d.spec;
  const geo = await loadSkGeo();
  const story = format === "story";
  const listRows = format === "original" ? 1 : story ? 10 : 3;
  const listCols = format === "original" ? 5 : story ? 1 : 2;
  const chipH = (story ? 60 : 52) * k;
  const listH = listRows * (chipH + 10 * k) + 36 * k;
  const mapH = Math.min(area.h - listH, area.w * (story ? 0.62 : 0.56));
  const mapBox = { x: area.x, y: area.y, w: area.w, h: mapH };
  panel(g, mapBox);
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land, { view: null });

  const ranked = rankStations(d.values, spec.stat);
  if (!ranked.length) {
    emptyNote(g, mapBox, "Za zvolené obdobie nie sú merania.");
  }
  const unit = AI_CHART_VARIABLES[spec.variable].unit;
  // najprv extrémy; susedná stanica sa vynechá, ak by sa bubliny prekrývali
  const r = 15 * k;
  const kept: Array<StationValue & { px: number; py: number }> = [];
  for (const s of ranked) {
    const [px, py] = project(s.lon, s.lat);
    if (kept.some((q) => Math.hypot(q.px - px, q.py - py) < r * 2.1)) continue;
    kept.push({ ...s, px, py });
  }
  const digits = spec.variable === "pressure" || spec.variable === "humidity" ? 0 : 1;
  for (const s of [...kept].reverse()) {
    const color = valueColor(spec.variable, s.value);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * k;
    ctx.beginPath();
    ctx.arc(s.px, s.py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * k;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.font = font(13 * k, true);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fmtValue(s.value, digits), s.px, s.py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // zoznam extrémov pod mapou
  let y = mapBox.y + mapBox.h + 30 * k;
  ctx.fillStyle = "#e2e8f0";
  ctx.font = font(17 * k, true);
  ctx.fillText(
    `${spec.stat === "min" ? "Najnižšie" : "Najvyššie"} hodnoty · ${d.values.length} staníc (na mape ${kept.length})`,
    area.x,
    y,
  );
  y += 14 * k;
  const gap = 12 * k;
  const chipW = (area.w - gap * (listCols - 1)) / listCols;
  ranked.slice(0, listRows * listCols).forEach((s, i) => {
    const cx = area.x + (i % listCols) * (chipW + gap);
    const cy = y + Math.floor(i / listCols) * (chipH + 10 * k);
    ctx.fillStyle = "#111a2e";
    roundRect(ctx, cx, cy, chipW, chipH, 10 * k);
    ctx.fill();
    const color = valueColor(spec.variable, s.value);
    ctx.fillStyle = color;
    ctx.fillRect(cx, cy + 10 * k, 5 * k, chipH - 20 * k);
    ctx.textBaseline = "middle";
    const val = `${fmtValue(s.value)} ${unit}`;
    ctx.font = font(18 * k, true);
    const vw = ctx.measureText(val).width;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(val, cx + chipW - 14 * k, cy + chipH / 2);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    const label = `${i + 1}. ${s.name}`;
    fitText(ctx, label, 16 * k, chipW - vw - 44 * k, true);
    ctx.fillText(label, cx + 18 * k, cy + chipH / 2);
    ctx.textBaseline = "alphabetic";
  });
}

export function aiChartFilename(spec: AiChartSpec, format: AiChartFormat, end: string): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const what = isStationsKind(spec.kind)
    ? `${spec.kind === "map" ? "mapa" : "rebricek"}-${spec.stat}`
    : spec.stations.map((s) => slug(s.name)).join("-");
  return `sws-${slug(AI_CHART_VARIABLES[spec.variable].short)}-${what}-${spec.hours}h-${end.slice(0, 13).replace(/[-T:]/g, "")}-${format}.png`;
}
