import type { SynopticFrame } from "@/lib/synoptic";

export function synopticColors() {
  const css = getComputedStyle(document.documentElement);
  return {
    pressure: css.getPropertyValue("--synoptic-pressure").trim(),
    high: css.getPropertyValue("--synoptic-cold").trim(),
    low: css.getPropertyValue("--synoptic-warm").trim(),
    cold: css.getPropertyValue("--synoptic-cold").trim(),
    warm: css.getPropertyValue("--synoptic-warm").trim(),
    occluded: css.getPropertyValue("--synoptic-occluded").trim(),
    halo: css.getPropertyValue("--synoptic-halo").trim(),
  };
}

export function drawSynopticPressure(ctx: CanvasRenderingContext2D, frame: SynopticFrame, project: (lon: number, lat: number) => [number, number]) {
  const colors = synopticColors();
  ctx.save();
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.font = "700 12px system-ui, sans-serif";
  for (const line of frame.isobars) {
    ctx.beginPath();
    line.points.forEach(([lat, lon], i) => { const [x, y] = project(lon, lat); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.strokeStyle = colors.halo;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = colors.pressure;
    ctx.lineWidth = line.value % 10 === 0 ? 1.8 : 1.2;
    ctx.stroke();
    const middle = line.points[Math.floor(line.points.length / 2)];
    if (middle) {
      const [x, y] = project(middle[1], middle[0]);
      ctx.strokeStyle = colors.halo; ctx.lineWidth = 4; ctx.strokeText(String(line.value), x, y);
      ctx.fillStyle = colors.pressure; ctx.fillText(String(line.value), x, y);
    }
  }
  for (const center of frame.centers) {
    const [x, y] = project(center.lon, center.lat);
    ctx.font = "900 28px system-ui, sans-serif";
    ctx.strokeStyle = colors.halo; ctx.lineWidth = 5;
    ctx.strokeText(center.kind === "high" ? "V" : "N", x, y);
    ctx.fillStyle = center.kind === "high" ? colors.high : colors.low;
    ctx.fillText(center.kind === "high" ? "V" : "N", x, y);
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.strokeText(String(center.value), x, y + 16);
    ctx.fillStyle = colors.pressure; ctx.fillText(String(center.value), x, y + 16);
  }
  ctx.restore();
}