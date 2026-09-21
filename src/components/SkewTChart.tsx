import { useEffect, useRef } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import type { SoundingLevel } from "@/lib/sounding.functions";
import { dewpointFromMixr, dryAdiabat, moistAdiabatStep, parcelStats } from "@/lib/sounding-math";

const P_BOT = 1050;
const P_TOP = 100;
const T_MIN = -40;
const T_MAX = 40;
const SKEW = 95; // o koľko °C sa posunie izoterma medzi spodkom a vrchom

type Box = { x: number; y: number; w: number; h: number };

function makeScales(box: Box) {
  const logBot = Math.log(P_BOT);
  const logTop = Math.log(P_TOP);
  const yOf = (p: number) => box.y + box.h - ((logBot - Math.log(p)) / (logBot - logTop)) * box.h;
  const xOf = (t: number, p: number) => {
    const y = yOf(p);
    const frac = (box.y + box.h - y) / box.h;
    // Spodná teplotná os musí využiť celú šírku grafu. Skew sa pridáva
    // až s výškou a všetko mimo zobrazenej oblasti oreže clipPath.
    return box.x + ((t - T_MIN + SKEW * frac) / (T_MAX - T_MIN)) * box.w;
  };
  return { yOf, xOf };
}

function clipPath(ctx: CanvasRenderingContext2D, box: Box) {
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
}

function drawBarb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  spdMs: number,
) {
  const knots = spdMs * 1.94384;
  const len = 26;
  // Smer zo sondáže je meteorologický smer ODKIAĽ vietor fúka.
  const rad = (dir * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const ex = x + dx * len;
  const ey = y + dy * len;

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  const px = -dy;
  const py = dx;
  let remaining = Math.round(knots / 5) * 5;
  let pos = 0;

  const spur = (fromEnd: number, size: number, filled: boolean) => {
    const bx = ex - dx * fromEnd;
    const by = ey - dy * fromEnd;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    if (filled) {
      const b2x = ex - dx * (fromEnd + 5);
      const b2y = ey - dy * (fromEnd + 5);
      ctx.lineTo(bx + px * size, by + py * size);
      ctx.lineTo(b2x, b2y);
      ctx.closePath();
      ctx.fillStyle = "#334155";
      ctx.fill();
    } else {
      ctx.lineTo(bx + px * size - dx * 3, by + py * size - dy * 3);
      ctx.stroke();
    }
  };

  while (remaining >= 50) {
    spur(pos, 9, true);
    remaining -= 50;
    pos += 7;
  }
  while (remaining >= 10) {
    spur(pos, 9, false);
    remaining -= 10;
    pos += 5;
  }
  if (remaining >= 5) spur(pos + 2, 5, false);
}

/** Skew-T log-p diagram vertikálneho profilu atmosféry. */
export default function SkewTChart({
  levels,
  width: widthProp,
  height: heightProp,
}: {
  levels: SoundingLevel[];
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const isMobile = useIsMobile();
  // Na mobile vyšší (portrétový) pomer, na PC široký ako v referenčnom diagrame.
  const width = widthProp ?? (isMobile ? 800 : 1200);
  const height = heightProp ?? (isMobile ? 900 : 820);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const box: Box = { x: 36, y: 18, w: width - 36 - 40, h: height - 18 - 34 };
    const { xOf, yOf } = makeScales(box);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(box.x, box.y, box.w, box.h);

    ctx.save();
    clipPath(ctx, box);

    // izobary
    ctx.font = "10px system-ui, sans-serif";
    for (const p of [1000, 925, 850, 700, 600, 500, 400, 300, 250, 200, 150, 100]) {
      const y = yOf(p);
      ctx.strokeStyle = "rgba(71,85,105,0.34)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(box.x, y);
      ctx.lineTo(box.x + box.w, y);
      ctx.stroke();
    }

    // izotermy (šikmé)
    for (let t = -40; t <= 40; t += 10) {
      ctx.strokeStyle = t === 0 ? "rgba(2,132,199,0.78)" : "rgba(71,85,105,0.28)";
      ctx.lineWidth = t === 0 ? 1.3 : 0.8;
      ctx.beginPath();
      ctx.moveTo(xOf(t, P_BOT), yOf(P_BOT));
      ctx.lineTo(xOf(t, P_TOP), yOf(P_TOP));
      ctx.stroke();
    }

    // suché adiabaty
    ctx.strokeStyle = "rgba(239,68,68,0.3)";
    ctx.lineWidth = 0.8;
    for (let th = -30; th <= 200; th += 10) {
      ctx.beginPath();
      let first = true;
      for (let p = P_BOT; p >= P_TOP; p -= 10) {
        const t = dryAdiabat(th, 1000, p);
        const x = xOf(t, p);
        const y = yOf(p);
        if (first) {
          ctx.moveTo(x, y);
          first = false;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // nasýtené adiabaty
    ctx.strokeStyle = "rgba(22,163,74,0.34)";
    for (let t0 = -20; t0 <= 40; t0 += 5) {
      ctx.beginPath();
      let t = t0;
      let first = true;
      for (let p = 1000; p >= P_TOP; p -= 10) {
        if (!first) t = moistAdiabatStep(t, p + 10, -10);
        const x = xOf(t, p);
        const y = yOf(p);
        if (first) {
          ctx.moveTo(x, y);
          first = false;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // čiary miešacieho pomeru
    ctx.strokeStyle = "rgba(202,138,4,0.38)";
    ctx.setLineDash([4, 4]);
    for (const w of [0.4, 1, 2, 4, 7, 10, 16, 24, 32]) {
      ctx.beginPath();
      let first = true;
      for (let p = 1000; p >= 300; p -= 20) {
        const td = dewpointFromMixr(w / 1000, p);
        const x = xOf(td, p);
        const y = yOf(p);
        if (first) {
          ctx.moveTo(x, y);
          first = false;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const stats = parcelStats(levels);

    // CAPE / CIN plochy
    if (stats) {
      const envAt = (p: number): number | null => {
        for (let i = 1; i < levels.length; i++) {
          const a = levels[i - 1]!;
          const b = levels[i]!;
          if (a.t == null || b.t == null) continue;
          if (p <= a.p && p >= b.p) {
            const f = (Math.log(a.p) - Math.log(p)) / (Math.log(a.p) - Math.log(b.p));
            return a.t + f * (b.t - a.t);
          }
        }
        return null;
      };
      const shade = (positive: boolean, color: string) => {
        ctx.fillStyle = color;
        for (let i = 1; i < stats.path.length; i++) {
          const a = stats.path[i - 1]!;
          const b = stats.path[i]!;
          const ea = envAt(a.p);
          const eb = envAt(b.p);
          if (ea == null || eb == null) continue;
          const diffA = a.t - ea;
          const diffB = b.t - eb;
          if (positive ? diffA <= 0 || diffB <= 0 : diffA >= 0 || diffB >= 0) continue;
          // CIN kreslíme len pod hladinou voľnej konvekcie
          if (!positive && stats.lfcP != null && b.p < stats.lfcP) continue;
          if (positive && stats.elP != null && b.p < stats.elP) continue;
          ctx.beginPath();
          ctx.moveTo(xOf(a.t, a.p), yOf(a.p));
          ctx.lineTo(xOf(b.t, b.p), yOf(b.p));
          ctx.lineTo(xOf(eb, b.p), yOf(b.p));
          ctx.lineTo(xOf(ea, a.p), yOf(a.p));
          ctx.closePath();
          ctx.fill();
        }
      };
      shade(true, "rgba(239,68,68,0.28)");
      shade(false, "rgba(59,130,246,0.22)");

      // dráha častice
      ctx.strokeStyle = "rgba(15,23,42,0.82)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      stats.path.forEach((pt, i) => {
        const x = xOf(pt.t, pt.p);
        const y = yOf(pt.p);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // krivky T a Td
    const drawCurve = (key: "t" | "td", color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      let first = true;
      for (const l of levels) {
        const v = l[key];
        if (v == null) continue;
        const x = xOf(v, l.p);
        const y = yOf(l.p);
        if (first) {
          ctx.moveTo(x, y);
          first = false;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    drawCurve("td", "#22c55e");
    drawCurve("t", "#ef4444");

    ctx.restore();

    // rám a popisky
    ctx.strokeStyle = "rgba(51,65,85,0.75)";
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    ctx.fillStyle = "#334155";
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "right";
    for (const p of [1000, 925, 850, 700, 600, 500, 400, 300, 250, 200, 150, 100]) {
      ctx.fillText(String(p), box.x - 6, yOf(p) + 3);
    }
    ctx.save();
    ctx.translate(14, box.y + box.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("tlak (hPa)", 0, 0);
    ctx.restore();

    ctx.textAlign = "center";
    for (let t = -40; t <= 40; t += 10) {
      const x = xOf(t, P_BOT);
      if (x < box.x || x > box.x + box.w) continue;
      ctx.fillText(`${t}`, x, box.y + box.h + 15);
    }
    ctx.fillText("teplota (°C)", box.x + box.w / 2, box.y + box.h + 30);

    // vetrové zástavky vpravo
    const barbX = box.x + box.w + 18;
    let lastY = Infinity;
    for (const l of levels) {
      if (l.dir == null || l.spd == null || l.p < P_TOP) continue;
      const y = yOf(l.p);
      if (lastY - y < 22) continue;
      lastY = y;
      drawBarb(ctx, barbX, y, l.dir, l.spd);
    }
  }, [levels, width, height]);

  return (
    <canvas
      ref={ref}
      data-sounding-chart
      style={{ width: "100%", maxWidth: width, aspectRatio: `${width} / ${height}` }}
      className="block h-auto rounded-lg"
    />
  );
}
