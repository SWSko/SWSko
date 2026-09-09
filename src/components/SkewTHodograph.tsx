import { useEffect, useRef } from "react";
import type { SoundingLevel } from "@/lib/sounding.functions";
import { hodographPoints } from "@/lib/sounding-math";

const BANDS: Array<[number, string]> = [
  [1000, "#ef4444"],
  [3000, "#f59e0b"],
  [6000, "#22c55e"],
  [10000, "#38bdf8"],
];

/** Hodograf vetra (m/s) do 10 km nad stanicou. */
export default function SkewTHodograph({
  levels,
  size = 260,
}: {
  levels: SoundingLevel[];
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, size, size);

    const pts = hodographPoints(levels);
    const max = Math.max(10, ...pts.map((p) => Math.hypot(p.u, p.v))) * 1.15;
    const cx = size / 2;
    const cy = size / 2;
    const scale = (size / 2 - 14) / max;

    ctx.strokeStyle = "rgba(148,163,184,0.28)";
    ctx.fillStyle = "#64748b";
    ctx.font = "9px system-ui, sans-serif";
    ctx.lineWidth = 0.8;
    const ringStep = max > 40 ? 20 : max > 20 ? 10 : 5;
    for (let r = ringStep; r <= max; r += ringStep) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillText(`${r}`, cx + r * scale - 10, cy - 3);
    }
    ctx.beginPath();
    ctx.moveTo(cx - size / 2 + 8, cy);
    ctx.lineTo(cx + size / 2 - 8, cy);
    ctx.moveTo(cx, cy - size / 2 + 8);
    ctx.lineTo(cx, cy + size / 2 - 8);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const band = BANDS.find(([h]) => b.agl <= h) ?? BANDS[BANDS.length - 1]!;
      ctx.strokeStyle = band[1];
      ctx.beginPath();
      ctx.moveTo(cx + a.u * scale, cy - a.v * scale);
      ctx.lineTo(cx + b.u * scale, cy - b.v * scale);
      ctx.stroke();
    }

    if (pts.length) {
      const p0 = pts[0]!;
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(cx + p0.u * scale, cy - p0.v * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [levels, size]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="rounded-lg" />;
}
