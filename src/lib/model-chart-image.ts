/** Obrázok grafu modelov pre okres v štýle SWS (canvas, len v prehliadači). */
import { fitText, fmtValue, font, roundRect } from "@/lib/ai-chart-render";
import { niceTicks } from "@/lib/ai-chart";
import type { ChartModel, ChartRow } from "@/lib/model-chart.data";

export type ModelChartView = "temp" | "precip" | "both";
export type ModelChartImageFormat = "fb" | "story";

const SIZE: Record<ModelChartImageFormat, { W: number; H: number; k: number }> = {
  fb: { W: 1200, H: 1200, k: 1.05 },
  story: { W: 1080, H: 1920, k: 1.2 },
};

const WEEKDAY = ["ne", "po", "ut", "st", "št", "pi", "so"];
/** „st 16. 12.“ z miestneho kľúča hodiny */
export function dayLabel(key: string): string {
  const d = new Date(`${key.slice(0, 10)}T12:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`;
}

export type ModelChartImageInput = {
  okres: string;
  rows: ChartRow[];
  models: ChartModel[];
  view: ModelChartView;
  /** zrážky za koľko hodín */
  bucket: number;
};

type Box = { x: number; y: number; w: number; h: number };

export function modelChartImageFilename(
  okres: string,
  view: ModelChartView,
  start: string,
): string {
  const slug = okres
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const what = view === "temp" ? "teplota" : view === "precip" ? "zrazky" : "teplota-zrazky";
  return `sws-modely-${slug}-${what}-${start.slice(0, 10)}.png`;
}

export async function renderModelChartImage(
  input: ModelChartImageInput,
  format: ModelChartImageFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const { W, H, k } = SIZE[format];
  const story = format === "story";
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const pad = 44 * k;
  const { rows, models, view, bucket } = input;
  if (!rows.length || !models.length) throw new Error("Vyber aspoň jeden model.");
  const showT = view !== "precip";
  const showP = view !== "temp";

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // ---------------------------------------------------------------- hlavička
  let y = (story ? 120 : 62) * k;
  const what = view === "temp" ? "Teplota" : view === "precip" ? "Zrážky" : "Teplota a zrážky";
  const title = `${what} podľa modelov – okres ${input.okres}`;
  ctx.fillStyle = "#ffffff";
  fitText(ctx, title, (story ? 40 : 34) * k, W - 2 * pad, true);
  ctx.fillText(title, pad, y);
  y += 34 * k;
  const first = rows[0]!.time;
  const last = rows[rows.length - 1]!.time;
  const sub = `${dayLabel(first)} ${first.slice(11, 16)} – ${dayLabel(last)} ${last.slice(11, 16)}${
    showP ? ` · zrážky za ${bucket} h` : ""
  } · automatický výstup modelov`;
  ctx.fillStyle = "#cbd5e1";
  fitText(ctx, sub, 18 * k, W - 2 * pad);
  ctx.fillText(sub, pad, y);
  y += 30 * k;

  // ---------------------------------------------------------------- legenda
  ctx.font = font(17 * k, true);
  const chipH = 38 * k;
  const gap = 10 * k;
  let cx = pad;
  for (const m of models) {
    const w = ctx.measureText(m.label).width + 46 * k;
    if (cx + w > W - pad) {
      cx = pad;
      y += chipH + gap;
    }
    ctx.fillStyle = "#111a2e";
    roundRect(ctx, cx, y, w, chipH, chipH / 2);
    ctx.fill();
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(cx + 20 * k, y + chipH / 2, 7 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(m.label, cx + 34 * k, y + chipH / 2 + 6 * k);
    cx += w + gap;
  }
  y += chipH + 18 * k;

  // ---------------------------------------------------------------- panel a osi
  const ftr = (story ? 150 : 56) * k;
  const box: Box = { x: pad, y, w: W - 2 * pad, h: H - ftr - y };
  ctx.fillStyle = "#111a2e";
  roundRect(ctx, box.x, box.y, box.w, box.h, 16 * k);
  ctx.fill();

  const vals = (prefix: string) =>
    rows.flatMap((r) =>
      models.map((m) => r[`${prefix}_${m.id}`]).filter((v): v is number => typeof v === "number"),
    );
  const tVals = showT ? vals("t") : [];
  const pVals = showP ? vals("p") : [];

  const tTicks = tVals.length
    ? (() => {
        const lo = Math.min(...tVals);
        const hi = Math.max(...tVals);
        const span = hi - lo || 1;
        return niceTicks(lo - span * 0.08, hi + span * 0.1, story ? 8 : 6);
      })()
    : [];
  const pMax = pVals.length ? Math.max(...pVals) : 0;
  // pri „oboje“ zrážky v spodnej časti grafu, aby neprekrývali teplotu
  const pTop = view === "both" ? Math.max(3, pMax * 2.5) : Math.max(1, pMax * 1.15);
  const pTicks = showP ? niceTicks(0, pTop, view === "both" ? 4 : story ? 8 : 6) : [];

  ctx.font = font(15 * k);
  const labW = (ticks: number[]) =>
    ticks.length
      ? Math.max(
          ...ticks.map((t) => ctx.measureText(fmtValue(t, Number.isInteger(t) ? 0 : 1)).width),
        )
      : 0;
  const left = showT ? labW(tTicks) + 30 * k : 28 * k;
  const right = showP ? labW(pTicks) + 30 * k : 28 * k;
  const plot: Box = {
    x: box.x + left,
    y: box.y + 40 * k,
    w: box.w - left - right,
    h: box.h - 40 * k - 52 * k,
  };
  const n = rows.length;
  const X = (i: number) => plot.x + (i / n) * plot.w;
  const tMin = tTicks[0] ?? 0;
  const tMaxV = tTicks[tTicks.length - 1] ?? 1;
  const pMaxV = pTicks[pTicks.length - 1] ?? 1;
  const YT = (v: number) => plot.y + plot.h - ((v - tMin) / (tMaxV - tMin)) * plot.h;
  const YP = (v: number) => plot.y + plot.h - (v / pMaxV) * plot.h;

  // jednotky nad osami
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(14 * k, true);
  if (showT) {
    ctx.textAlign = "right";
    ctx.fillText("°C", plot.x - 12 * k, plot.y - 16 * k);
  }
  if (showP) {
    ctx.textAlign = "left";
    ctx.fillText(`mm/${bucket} h`, plot.x + plot.w + 12 * k, plot.y - 16 * k);
  }

  // mriežka podľa hlavnej osi
  const grid = showT ? { ticks: tTicks, Y: YT } : { ticks: pTicks, Y: YP };
  for (const t of grid.ticks) {
    const yy = Math.round(grid.Y(t)) + 0.5;
    const zero = showT && t === 0;
    ctx.strokeStyle = zero ? "#64748b" : "#1f2a40";
    ctx.lineWidth = zero ? 2 * k : 1;
    ctx.beginPath();
    ctx.moveTo(plot.x, yy);
    ctx.lineTo(plot.x + plot.w, yy);
    ctx.stroke();
  }
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(15 * k);
  if (showT) {
    ctx.textAlign = "right";
    for (const t of tTicks)
      ctx.fillText(fmtValue(t, Number.isInteger(t) ? 0 : 1), plot.x - 12 * k, YT(t) + 5 * k);
  }
  if (showP) {
    ctx.textAlign = "left";
    for (const t of pTicks)
      ctx.fillText(
        fmtValue(t, Number.isInteger(t) ? 0 : 1),
        plot.x + plot.w + 12 * k,
        YP(t) + 5 * k,
      );
  }

  // os X: polnoc s dátumom, medzi tým hodiny
  const days = n / 24;
  const step = days <= 2 ? 6 : days <= 3 ? (story ? 12 : 6) : days <= 5 ? 12 : 24;
  ctx.textAlign = "center";
  rows.forEach((r, i) => {
    const h = Number(r.time.slice(11, 13));
    if (h % step !== 0) return;
    const xx = Math.round(X(i)) + 0.5;
    ctx.strokeStyle = h === 0 ? "#334155" : "#1a2438";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xx, plot.y);
    ctx.lineTo(xx, plot.y + plot.h);
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.font = font(15 * k, h === 0);
    const label = h === 0 ? dayLabel(r.time) : `${String(h).padStart(2, "0")}:00`;
    // dátum by na okraji vyliezol z panela
    if (xx + ctx.measureText(label).width / 2 > box.x + box.w - 4 * k) return;
    ctx.fillText(label, xx, plot.y + plot.h + 26 * k);
  });
  ctx.textAlign = "left";

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y - 4 * k, plot.w, plot.h + 8 * k);
  ctx.clip();

  // zrážky: schody s jemnou výplňou
  if (showP) {
    const bottom = plot.y + plot.h;
    for (const m of models) {
      const key = `p_${m.id}`;
      let i = 0;
      while (i < n) {
        if (typeof rows[i]![key] !== "number") {
          i++;
          continue;
        }
        // súvislý úsek s hodnotami
        let j = i;
        while (j < n && typeof rows[j]![key] === "number") j++;
        ctx.beginPath();
        ctx.moveTo(X(i), bottom);
        for (let q = i; q < j; q++) {
          const yv = YP(rows[q]![key] as number);
          ctx.lineTo(X(q), yv);
          ctx.lineTo(X(q + 1), yv);
        }
        ctx.lineTo(X(j), bottom);
        ctx.closePath();
        ctx.fillStyle = `${m.color}${view === "both" ? "26" : "38"}`;
        ctx.fill();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2.5 * k;
        ctx.lineJoin = "miter";
        ctx.beginPath();
        for (let q = i; q < j; q++) {
          const yv = YP(rows[q]![key] as number);
          if (q === i) ctx.moveTo(X(q), yv);
          else ctx.lineTo(X(q), yv);
          ctx.lineTo(X(q + 1), yv);
        }
        ctx.stroke();
        i = j;
      }
    }
  }

  // teplota: čiary (vlastné modely hrubšie)
  if (showT) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const m of models) {
      const key = `t_${m.id}`;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = (m.own ? 4.5 : 3.5) * k;
      ctx.beginPath();
      let open = false;
      rows.forEach((r, i) => {
        const v = r[key];
        if (typeof v !== "number") {
          open = false;
          return;
        }
        const xx = X(i + 0.5);
        if (!open) ctx.moveTo(xx, YT(v));
        else ctx.lineTo(xx, YT(v));
        open = true;
      });
      ctx.stroke();
    }
  }
  ctx.restore();

  // ---------------------------------------------------------------- pätička
  const by = story ? H - 70 * k : H - 20 * k;
  const own = models.some((m) => m.own);
  const ext = models.some((m) => !m.own);
  const src = `Zdroj: ${[own ? "ICON-EU a ALADIN – výpočet SWS" : "", ext ? "Open-Meteo" : ""]
    .filter(Boolean)
    .join(", ")}`;
  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "left";
  fitText(ctx, src, 14 * k, W / 2 - pad);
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
