/**
 * Náhľad pre zdieľanie predpovede (1200×630 JPEG) s dátumom predpovede.
 * Podklad (pozadie, logo, ikonky) je public/og/predpovede-podklad.jpg
 * z generátora scripts/og-images, text a kalendár dokreslí server.
 */
import jpeg from "jpeg-js";
import { createServerCanvasEnvironment } from "@/lib/canvas2d.server";

const W = 1200;
const H = 630;
const ACCENT = "#38bdf8";

const WEEKDAYS = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"];
const MONTHS = [
  "január",
  "február",
  "marec",
  "apríl",
  "máj",
  "jún",
  "júl",
  "august",
  "september",
  "október",
  "november",
  "december",
];
const MONTHS_GEN = [
  "januára",
  "februára",
  "marca",
  "apríla",
  "mája",
  "júna",
  "júla",
  "augusta",
  "septembra",
  "októbra",
  "novembra",
  "decembra",
];

/** Dátum v slovenskom čase (rok, mesiac 0–11, deň, deň v týždni 0–6). */
export function bratislavaDate(input: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(input);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const year = get("year");
  const month = get("month") - 1;
  const day = get("day");
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
  return { year, month, day, weekday };
}

/** „pondelok 7. decembra 2026“ */
export function formatForecastDate(input: Date): string {
  const d = bratislavaDate(input);
  return `${WEEKDAYS[d.weekday]} ${d.day}. ${MONTHS_GEN[d.month]} ${d.year}`;
}

/**
 * Dátum, na ktorý predpoveď platí: z názvu („… na pondelok 7. 12. 2026“,
 * „… 7.12.“), inak dátum zverejnenia.
 */
export function forecastDate(title: string, publishedAt: Date): Date {
  const m = title.match(/(?:^|[^\d])(\d{1,2})\.\s*(\d{1,2})\.(?:\s*(\d{4}))?/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    const pub = bratislavaDate(publishedAt);
    let year = m[3] ? Number(m[3]) : pub.year;
    // predpoveď z konca decembra na január
    if (!m[3] && month < pub.month - 6) year += 1;
    const date = new Date(Date.UTC(year, month, day, 12));
    if (day >= 1 && day <= 31 && month >= 0 && month <= 11 && date.getUTCMonth() === month)
      return date;
  }
  return publishedAt;
}

type Ctx = CanvasRenderingContext2D;

export function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  // delíme len na bežných medzerách – nezlomiteľné (napr. v dátume) držia spolu
  for (const word of text.split(/ +/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export async function renderForecastOg(
  origin: string,
  input: { title: string; date: Date; path: string },
): Promise<Uint8Array> {
  const env = await createServerCanvasEnvironment(origin);
  const canvas = env.createCanvas();
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d") as Ctx;

  const bg =
    (await env.loadImage("/og/predpovede-podklad.jpg")) ??
    (await env.loadImage("/og/predpovede-podklad.jpg"));
  if (bg) ctx.drawImage(bg, 0, 0, W, H);
  else {
    ctx.fillStyle = "#08101f";
    ctx.fillRect(0, 0, W, H);
  }

  // štítok
  let y = 168;
  const tag = "Predpoveď SWS";
  ctx.font = "700 20px Inter";
  ctx.textBaseline = "middle";
  const tw = ctx.measureText(tag).width + 32;
  ctx.beginPath();
  ctx.roundRect(60, y - 20, tw, 40, 20);
  ctx.fillStyle = hexA(ACCENT, 0.22);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(tag, 76, y + 1);
  y += 54;

  // nadpis (max. 3 riadky)
  const title = (input.title.trim() || "Predpoveď počasia").replace(
    /(\d{1,2}\.)\s*(\d{1,2}\.)(?:\s*(\d{4}))?/g,
    (_, d: string, m: string, y?: string) => `${d} ${m}${y ? ` ${y}` : ""}`,
  );
  let size = 64;
  ctx.font = `900 ${size}px Inter`;
  let lines = wrap(ctx, title, 540);
  while (lines.length > 3 && size > 40) {
    size -= 4;
    ctx.font = `900 ${size}px Inter`;
    lines = wrap(ctx, title, 540);
  }
  if (lines.length > 3) {
    lines = lines.slice(0, 3);
    lines[2] = lines[2]!.replace(/\s*\S*$/, "") + "…";
  }
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  y += size * 0.55;
  for (const l of lines) {
    ctx.fillText(l, 60, y);
    y += size * 1.08;
  }

  // dátum pod nadpisom – len ak ho nemá už nadpis
  if (!/\d{1,2}\.\s*\d{1,2}\./.test(input.title)) {
    ctx.font = "700 26px Inter";
    ctx.fillStyle = ACCENT;
    ctx.fillText(formatForecastDate(input.date), 60, Math.min(y + 8, H - 128));
  }

  // adresa
  ctx.font = "700 22px Inter";
  const url = "swsko.sk" + input.path;
  const uw = ctx.measureText(url).width + 40;
  ctx.beginPath();
  ctx.roundRect(60, H - 92, uw, 46, 23);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.fillStyle = "#04101f";
  ctx.textBaseline = "middle";
  ctx.fillText(url, 80, H - 68);

  // kalendár vpravo
  const d = bratislavaDate(input.date);
  const cx = 740;
  const cy = 130;
  const cw = 340;
  const ch = 370;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 32);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 32);
  ctx.clip();
  ctx.fillStyle = ACCENT;
  ctx.fillRect(cx, cy, cw, 86);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#04101f";
  ctx.font = "900 34px Inter";
  ctx.fillText(WEEKDAYS[d.weekday]!.toUpperCase(), cx + cw / 2, cy + 45);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 150px Inter";
  ctx.fillText(String(d.day), cx + cw / 2, cy + 200);
  ctx.fillStyle = "#c3cfe0";
  ctx.font = "700 32px Inter";
  ctx.fillText(`${MONTHS[d.month]} ${d.year}`, cx + cw / 2, cy + 318);
  ctx.textAlign = "left";

  const bmp = (
    canvas as unknown as { toBitmap(): { width: number; height: number; data: Uint8ClampedArray } }
  ).toBitmap();
  const out = jpeg.encode({ width: bmp.width, height: bmp.height, data: bmp.data }, 86);
  return new Uint8Array(out.data);
}
