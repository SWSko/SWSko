/** Obrázok ročného porovnania stanice v štýle SWS (canvas, len v prehliadači). */
import { niceTicks } from "@/lib/ai-chart";
import { fitText, font, roundRect } from "@/lib/ai-chart-render";
import { type CHARTS, COLOR_A, COLOR_B, fmt, MONTHS } from "@/lib/station-climate-view";

export type StationClimateImageInput = {
  title: string;
  spec: (typeof CHARTS)[number];
  a: Array<number | null>;
  b: Array<number | null> | null;
  labelA: string;
  labelB: string | null;
  /** súhrnné čísla nad grafom */
  facts: Array<{ label: string; value: string; note: string }>;
};

const SIZE = { fb: { W: 1200, H: 1200, k: 1.05 }, story: { W: 1080, H: 1920, k: 1.2 } };

export async function renderStationClimateImage(
  input: StationClimateImageInput,
  format: "fb" | "story",
): Promise<{ dataUrl: string; blob: Blob }> {
  const { W, H, k } = SIZE[format];
  const story = format === "story";
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const pad = 44 * k;
  const { spec, a, b, labelA, labelB, facts } = input;

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  let y = (story ? 120 : 66) * k;
  ctx.fillStyle = "#ffffff";
  fitText(ctx, input.title, 40 * k, W - 2 * pad, true);
  ctx.fillText(input.title, pad, y);
  y += 38 * k;
  ctx.fillStyle = "#cbd5e1";
  const sub = `${spec.title} (${spec.unit})`;
  fitText(ctx, sub, 22 * k, W - 2 * pad);
  ctx.fillText(sub, pad, y);
  y += 30 * k;

  // súhrnné čísla: na šírku vedľa seba, v príbehu pod sebou
  const gap = 14 * k;
  const cols = story ? 1 : Math.max(1, facts.length);
  const fw = (W - 2 * pad - gap * (cols - 1)) / cols;
  const fh = 118 * k;
  facts.forEach((f, i) => {
    const x = pad + (i % cols) * (fw + gap);
    const top = y + Math.floor(i / cols) * (fh + gap);
    ctx.fillStyle = "#111a2e";
    roundRect(ctx, x, top, fw, fh, 14 * k);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    fitText(ctx, f.label, 17 * k, fw - 36 * k);
    ctx.fillText(f.label, x + 18 * k, top + 30 * k);
    ctx.fillStyle = "#ffffff";
    fitText(ctx, f.value, 34 * k, fw - 36 * k, true);
    ctx.fillText(f.value, x + 18 * k, top + 70 * k);
    ctx.fillStyle = "#cbd5e1";
    fitText(ctx, f.note, 17 * k, fw - 36 * k);
    ctx.fillText(f.note, x + 18 * k, top + 100 * k);
  });
  if (facts.length) y += Math.ceil(facts.length / cols) * (fh + gap) + 10 * k;

  // legenda
  let x = pad;
  y += 22 * k;
  for (const [label, color] of [
    [labelA, COLOR_A],
    [labelB, COLOR_B],
  ] as const) {
    if (!label) continue;
    ctx.fillStyle = color;
    roundRect(ctx, x, y - 15 * k, 18 * k, 18 * k, 4 * k);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = font(20 * k, true);
    ctx.fillText(label, x + 27 * k, y);
    x += ctx.measureText(label).width + 60 * k;
  }
  y += 20 * k;

  // graf
  const box = { x: pad, y, w: W - 2 * pad, h: H - (story ? 160 : 60) * k - y };
  ctx.fillStyle = "#111a2e";
  roundRect(ctx, box.x, box.y, box.w, box.h, 16 * k);
  ctx.fill();
  const all = [...a, ...(b ?? [])].filter((v): v is number => v != null);
  if (!all.length) throw new Error("Pre tento graf nie sú údaje.");
  const bars = spec.key === "precip" || spec.key === "sun";
  const lo = bars ? 0 : Math.min(0, ...all);
  const hi = Math.max(...all, bars ? 1 : 0);
  const ticks = niceTicks(lo, hi + (hi - lo) * 0.08, story ? 8 : 6);
  const [t0, t1] = [ticks[0]!, ticks[ticks.length - 1]!];
  const plot = {
    x: box.x + 74 * k,
    y: box.y + 34 * k,
    w: box.w - 98 * k,
    h: box.h - 34 * k - 54 * k,
  };
  const Y = (v: number) => plot.y + plot.h - ((v - t0) / (t1 - t0)) * plot.h;
  const slot = plot.w / 12;
  ctx.font = font(18 * k);
  for (const t of ticks) {
    ctx.strokeStyle = t === 0 ? "#64748b" : "#1f2a40";
    ctx.lineWidth = t === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(plot.x, Y(t));
    ctx.lineTo(plot.x + plot.w, Y(t));
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "right";
    ctx.fillText(fmt(t, Number.isInteger(t) ? 0 : 1), plot.x - 12 * k, Y(t) + 6 * k);
  }
  ctx.textAlign = "center";
  MONTHS.forEach((m, i) => ctx.fillText(m, plot.x + (i + 0.5) * slot, plot.y + plot.h + 34 * k));

  const series = [...(b && labelB ? [{ v: b, color: COLOR_B }] : []), { v: a, color: COLOR_A }];
  if (bars) {
    const bw = (slot * 0.76) / series.length;
    series.forEach((s, j) => {
      ctx.fillStyle = s.color;
      s.v.forEach((v, i) => {
        if (v == null || v <= 0) return;
        const left = plot.x + i * slot + slot * 0.12 + j * bw + 1;
        const top = Y(v);
        const r = Math.min(5 * k, Y(0) - top);
        ctx.beginPath();
        ctx.moveTo(left, Y(0));
        ctx.lineTo(left, top + r);
        ctx.quadraticCurveTo(left, top, left + r, top);
        ctx.lineTo(left + bw - 2 - r, top);
        ctx.quadraticCurveTo(left + bw - 2, top, left + bw - 2, top + r);
        ctx.lineTo(left + bw - 2, Y(0));
        ctx.closePath();
        ctx.fill();
      });
    });
  } else {
    for (const s of series) {
      ctx.strokeStyle = ctx.fillStyle = s.color;
      ctx.lineWidth = 4 * k;
      ctx.lineJoin = "round";
      ctx.beginPath();
      let open = false;
      s.v.forEach((v, i) => {
        if (v == null) {
          open = false;
          return;
        }
        const px = plot.x + (i + 0.5) * slot;
        if (open) ctx.lineTo(px, Y(v));
        else ctx.moveTo(px, Y(v));
        open = true;
      });
      ctx.stroke();
      s.v.forEach((v, i) => {
        if (v == null) return;
        ctx.beginPath();
        ctx.arc(plot.x + (i + 0.5) * slot, Y(v), 6 * k, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  // pätička
  const by = story ? H - 70 * k : H - 22 * k;
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = font(16 * k);
  ctx.fillText("Údaje: SHMÚ, spracovanie SWS", pad, by);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(18 * k, true);
  ctx.fillText("Severe Weather Slovakia · swsko.sk", W - pad, by);

  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob(
      (v) => (v ? res(v) : rej(new Error("Obrázok sa nepodarilo vytvoriť."))),
      "image/png",
    ),
  );
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
