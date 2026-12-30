// Obrázok výškovej mapy na stiahnutie (pôvodný výrez, FB 1200 × 1200, Story 1080 × 1920).
// Mapu kreslí rovnaká funkcia ako živá vrstva, len s väčším písmom a čiarami.
import {
  LINE_STEP,
  drawUpper,
  fillColor,
  invMercY,
  mercY,
  tempLineStep,
  type FillKind,
  type Isolines,
  type View,
} from "@/lib/upper-render";
import {
  GPH_RANGE,
  LEVEL_RANGE,
  UPPER_MODEL_LABEL,
  type UpperFrame,
  type UpperLevel,
  type UpperMeta,
} from "@/lib/upper-temp";

export type UpperImageFormat = "original" | "fb" | "story";

export type UpperImageInput = {
  meta: UpperMeta;
  frame: UpperFrame;
  index: number;
  level: UpperLevel;
  fill: FillKind;
  lines: Isolines;
  view: View;
  borders: number[][][] | null;
  sk: number[][][] | null;
};

const fmtLocal = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const fmtInit = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${d.getUTCFullYear()} ${String(d.getUTCHours()).padStart(2, "0")} UTC`;
};

/** Popis vrstiev, napr. „Geopotenciál 500 hPa + tlak na hladine mora + teplota 500 hPa“. */
export function layerTitle(level: UpperLevel, fill: FillKind, lines: Isolines) {
  const gph = `geopotenciál ${level} hPa`,
    temp = `teplota ${level} hPa`;
  // plocha prvá, potom čiary
  const parts: string[] = fill === "gph" ? [gph] : fill === "temp" ? [temp] : [];
  if (lines.gph && fill !== "gph") parts.push(gph);
  if (lines.temp && fill !== "temp") parts.push(temp);
  if (lines.msl) parts.push("tlak na hladine mora");
  const s = parts.join(" + ") || `${level} hPa`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Výrez pre daný pomer strán so stredom aktuálneho výrezu: celý výrez (contain) alebo vyplnený (cover). */
function fitView(v: View, w: number, h: number, cover = false): View {
  const yN = mercY(v.n),
    yS = mercY(v.s);
  const lonRad = ((v.e - v.w) * Math.PI) / 180;
  const per = (cover ? Math.min : Math.max)(lonRad / w, (yN - yS) / h); // rad / px
  const cx = (v.w + v.e) / 2,
    cy = (yN + yS) / 2;
  const half = (per * w * 180) / Math.PI / 2;
  const hy = (per * h) / 2;
  return {
    w: cx - half,
    e: cx + half,
    n: invMercY(Math.min(cy + hy, 3.1)),
    s: invMercY(Math.max(cy - hy, -3.1)),
  };
}

/** Pri Story videu zakrýva horný a dolný okraj rozhranie Instagramu, obsah je preto medzi nimi. */
const STORY_SAFE = { top: 200, bottom: 220 };

/**
 * Nakreslí hotovú grafiku na plátno a nastaví mu rozmery.
 * `video`: šírka 1080, v hlavičke veľký čas platnosti.
 */
export function paintUpper(
  c: HTMLCanvasElement,
  inp: UpperImageInput,
  format: UpperImageFormat,
  video = false,
) {
  const W = format === "original" ? 1600 : format === "fb" && !video ? 1200 : 1080;
  const safe = video && format === "story" ? STORY_SAFE : { top: 0, bottom: 0 };
  const k = W / 900;
  const pad = Math.round(36 * k * 0.8);
  const hdr = Math.round(120 * k * (format === "story" ? 1.25 : 1));
  const notes = [
    inp.fill === "gph" ? `plocha: geopotenciál (dam) po 4 dam` : null,
    inp.fill === "temp" ? `plocha: teplota (°C) po 2 °C` : null,
    inp.lines.msl ? `biele čiary: tlak na hladine mora po ${LINE_STEP.msl} hPa` : null,
    inp.lines.gph
      ? `${inp.fill !== "none" ? "čierne" : "svetlé"} čiary: geopotenciál po ${LINE_STEP.gph} dam`
      : null,
    inp.lines.temp ? `sivé prerušované: izotermy po ${tempLineStep(inp.fill)} °C` : null,
  ].filter(Boolean) as string[];
  // poznámky do riadkov podľa šírky (výška päty podľa obsahu)
  const noteFont = `${13 * k}px system-ui, sans-serif`;
  const mctx = document.createElement("canvas").getContext("2d");
  const noteLines: string[] = [];
  if (mctx) mctx.font = noteFont;
  let cur = "";
  for (const part of notes) {
    const next = cur ? `${cur} · ${part}` : part;
    if (mctx && mctx.measureText(next).width > W - 2 * pad && cur) {
      noteLines.push(cur);
      cur = part;
    } else cur = next;
  }
  if (cur) noteLines.push(cur);
  const ftr = Math.round(
    (inp.fill !== "none" ? 50 * k : 0) + 22 * k + noteLines.length * 20 * k + 44 * k,
  );
  let mapH: number;
  let view: View;
  if (format === "original") {
    const v = inp.view;
    mapH = Math.round(
      Math.min(
        2000,
        Math.max(700, (W * (mercY(v.n) - mercY(v.s))) / (((v.e - v.w) * Math.PI) / 180)),
      ),
    );
    view = v;
  } else {
    const H = format === "fb" ? W : 1920;
    mapH = H - hdr - ftr - safe.top - safe.bottom;
    // Story na výšku: výrez vyplní celú plochu (bočné okraje sa orežú)
    view = fitView(inp.view, W, mapH, format === "story");
  }
  const H = hdr + mapH + ftr;
  const fullH = H + safe.top + safe.bottom;
  if (c.width !== W) c.width = W;
  if (c.height !== fullH) c.height = fullH;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, fullH);
  ctx.save();
  ctx.translate(0, safe.top);

  ctx.save();
  ctx.translate(0, hdr);
  ctx.beginPath();
  ctx.rect(0, 0, W, mapH);
  ctx.clip();
  drawUpper(ctx, {
    W,
    H: mapH,
    view,
    grid: inp.meta.grid,
    frame: inp.frame,
    level: inp.level,
    fill: inp.fill,
    lines: inp.lines,
    borders: inp.borders,
    sk: inp.sk,
    k,
    background: "#1e293b",
  });
  ctx.restore();

  // hlavička: čo, model, beh, krok a platnosť
  const m = inp.meta;
  const valid = m.times[inp.index]!;
  const step = m.steps[inp.index];
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  const title = `${layerTitle(inp.level, inp.fill, inp.lines)} · ${UPPER_MODEL_LABEL[m.model]}`;
  let ts = 30 * k;
  ctx.font = `bold ${ts}px system-ui, sans-serif`;
  while (ctx.measureText(title).width > W - 2 * pad && ts > 14) {
    ts -= 1;
    ctx.font = `bold ${ts}px system-ui, sans-serif`;
  }
  ctx.fillText(title, pad, hdr * 0.45);
  ctx.font = `${17 * k}px system-ui, sans-serif`;
  ctx.fillStyle = "#cbd5e1";
  const when = [
    m.init ? `Beh ${fmtInit(m.init)}` : null,
    Number.isFinite(step) ? `+${step} h` : null,
    video ? null : `platnosť ${fmtLocal(valid)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  if (video) {
    ctx.textAlign = "right";
    ctx.fillText(when, W - pad, hdr * 0.82);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${27 * k}px system-ui, sans-serif`;
    ctx.fillText(fmtLocal(valid), pad, hdr * 0.82);
  } else ctx.fillText(when, pad, hdr * 0.78);

  // päta: stupnica plochy, popis čiar, zdroje
  let y = hdr + mapH + 22 * k;
  if (inp.fill !== "none") {
    const fill = inp.fill;
    const [lo, hi] = fill === "temp" ? LEVEL_RANGE[inp.level] : GPH_RANGE[inp.level];
    const { color, step: bandStep } = fillColor(inp.level, fill);
    const lw = W - 2 * pad;
    const n = Math.round((hi - lo) / bandStep);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = `rgb(${color(lo + i * bandStep + bandStep / 2).join(",")})`;
      ctx.fillRect(pad + (i * lw) / n, y, Math.ceil(lw / n), 16 * k);
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `${13 * k}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    const tick = fill === "temp" ? 6 : inp.level === 500 ? 12 : 8;
    for (let t = lo; t <= hi; t += tick)
      ctx.fillText(String(t), pad + ((t - lo) / (hi - lo)) * lw, y + 32 * k);
    ctx.textAlign = "left";
    y += 50 * k;
  }
  ctx.font = noteFont;
  ctx.fillStyle = "#cbd5e1";
  for (const l of noteLines) {
    ctx.fillText(l, pad, y);
    y += 20 * k;
  }
  ctx.fillStyle = "#94a3b8";
  ctx.font = `${12 * k}px system-ui, sans-serif`;
  ctx.fillText("GFS © NOAA · ECMWF IFS open data (CC BY 4.0) · ICON © DWD", pad, H - 18 * k);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${15 * k}px system-ui, sans-serif`;
  ctx.fillText("Severe Weather Slovakia · swsko.sk", W - pad, H - 18 * k);
  ctx.textAlign = "left";
  ctx.restore();
}

export async function renderUpperImage(
  inp: UpperImageInput,
  format: UpperImageFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const c = document.createElement("canvas");
  paintUpper(c, inp, format);
  const blob = await new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Obrázok sa nepodarilo vytvoriť."))), "image/png"),
  );
  return { dataUrl: c.toDataURL("image/png"), blob };
}

export function upperFilename(inp: UpperImageInput) {
  const kind = [
    (inp.fill === "gph" || inp.lines.gph) && "geopotencial",
    (inp.fill === "temp" || inp.lines.temp) && "teplota",
    inp.lines.msl && "tlak",
  ]
    .filter(Boolean)
    .join("-");
  const t = inp.meta.times[inp.index]!.slice(0, 13).replace(/[-T:]/g, "");
  return `sws-${kind || "mapa"}-${inp.level}hpa-${inp.meta.model}-${t}.png`;
}
