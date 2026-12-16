import type { Feature, FeatureCollection, Position } from "geojson";
import type { WindowExtremes, WindowStation } from "@/lib/temp-window.server";
import { Raster, color, drawText, fetchImage, loadFont } from "@/lib/raster.server";
import logoAsset from "@/assets/logo.png.asset.json";

const W = 1200;
const H = 1200;

/** Farba podľa teploty — zladená s klientskou grafikou. */
function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

function polygonsOf(feature: Feature): Position[][] {
  const g = feature.geometry;
  if (g.type === "Polygon") return g.coordinates as Position[][];
  if (g.type === "MultiPolygon") return (g.coordinates as Position[][][]).flat();
  return [];
}

function makeProjection(
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const f of geo.features) {
    for (const ring of polygonsOf(f)) {
      for (const [lon, lat] of ring as [number, number][]) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  const latRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const kx = Math.cos(latRad);
  const spanX = (maxLon - minLon) * kx;
  const spanY = maxLat - minLat;
  const scale = Math.min(box.w / spanX, box.h / spanY);
  const offX = box.x + (box.w - spanX * scale) / 2;
  const offY = box.y + (box.h - spanY * scale) / 2;
  return (lon: number, lat: number): [number, number] => [
    offX + (lon - minLon) * kx * scale,
    offY + (maxLat - lat) * scale,
  ];
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Bratislava",
  });
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

async function fetchDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    return `data:${type};base64,${toBase64(new Uint8Array(await res.arrayBuffer()))}`;
  } catch {
    return null;
  }
}

function heroCard(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  station: WindowStation,
): string {
  const color = tempColor(station.temp);
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="rgba(15,23,42,0.62)" stroke="rgba(255,255,255,0.09)"/>
      <rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="${color}"/>
      <text x="${x + 26}" y="${y + 38}" fill="${color}" font-family="Inter" font-weight="700" font-size="15" letter-spacing="1.5">${esc(label.toUpperCase())}</text>
      <text x="${x + 26}" y="${y + 96}" fill="#f8fafc" font-family="Inter" font-weight="900" font-size="54">${station.temp.toFixed(1)} °C</text>
      <text x="${x + 26}" y="${y + 128}" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="22">${esc(station.name)}</text>
      <text x="${x + 26}" y="${y + 154}" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="16">o ${fmtTime(station.time)}</text>
    </g>`;
}

/** Zostaví SVG grafiku s mapou a teplotnými štítkami. */
export async function buildTempWindowSvg(data: WindowExtremes, origin: string): Promise<string> {
  const base = origin.replace(/\/$/, "");
  const [geo, logo] = await Promise.all([
    fetch(`${base}/data/sk-districts.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
    fetchDataUrl(`${base}${logoAsset.url}`),
  ]);

  const night = data.mode === "night";
  const accent = night ? "#38bdf8" : "#fb923c";
  const mapBox = { x: 48, y: 200, w: W - 96, h: 620 };
  const project = makeProjection(geo, mapBox);

  const paths = geo.features
    .map((f) => {
      const d = polygonsOf(f)
        .map((ring) => {
          const pts = (ring as [number, number][]).map(([lon, lat]) => {
            const [px, py] = project(lon, lat);
            return `${px.toFixed(1)},${py.toFixed(1)}`;
          });
          return `M${pts.join("L")}Z`;
        })
        .join(" ");
      return `<path d="${d}" fill="#2b3d59" fill-opacity="0.85" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`;
    })
    .join("");

  const placed: Array<{ x: number; y: number }> = [];
  const labels: string[] = [];
  for (const s of data.stations) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    if (placed.some((p) => Math.abs(p.x - px) < 50 && Math.abs(p.y - py) < 22)) continue;
    placed.push({ x: px, y: py });
    const text = `${s.temp.toFixed(1)}°`;
    const bw = text.length * 10 + 16;
    labels.push(
      `<g><rect x="${(px - bw / 2).toFixed(1)}" y="${(py - 12).toFixed(1)}" width="${bw}" height="24" rx="12" fill="rgba(7,11,20,0.82)" stroke="rgba(255,255,255,0.14)"/>` +
        `<text x="${px.toFixed(1)}" y="${(py + 5).toFixed(1)}" text-anchor="middle" fill="${tempColor(s.temp)}" font-family="Inter" font-weight="700" font-size="16">${text}</text></g>`,
    );
  }

  const sorted = [...data.stations].sort((a, b) => b.temp - a.temp);
  const warmest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const cardY = mapBox.y + mapBox.h + 32;
  const cardW = (W - 96 - 20) / 2;
  const cardH = 176;

  const cards = [
    coldest
      ? heroCard(
          48,
          cardY,
          cardW,
          cardH,
          night ? "Najchladnejšie v noci" : "Najnižšie denné maximum",
          coldest,
        )
      : "",
    warmest && warmest !== coldest
      ? heroCard(
          48 + cardW + 20,
          cardY,
          cardW,
          cardH,
          night ? "Najteplejšie v noci" : "Najvyššia denná teplota",
          warmest,
        )
      : "",
  ].join("");

  const subtitle = `${fmtDate(data.from)} ${fmtTime(data.from)} – ${fmtDate(data.to)} ${fmtTime(data.to)} · ${data.stations.length} staníc`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#111c2e"/>
      <stop offset="55%" stop-color="#0b1220"/>
      <stop offset="100%" stop-color="#070b14"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${logo ? `<image href="${logo}" x="48" y="46" width="72" height="72" preserveAspectRatio="xMidYMid meet"/>` : ""}
  <text x="${logo ? 136 : 48}" y="82" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="26">Severe Weather Slovakia</text>
  <text x="${logo ? 136 : 48}" y="108" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="17">${esc(night ? "Teplota vzduchu v noci" : "Teplota vzduchu cez deň")}</text>
  <text x="48" y="158" fill="#f8fafc" font-family="Inter" font-weight="900" font-size="40">${esc(night ? "Nočné minimá" : "Denné maximá")}</text>
  <text x="48" y="184" fill="${accent}" font-family="Inter" font-weight="700" font-size="17">${esc(subtitle)}</text>
  ${paths}
  ${labels.join("")}
  ${cards}
  <text x="48" y="${H - 40}" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="16">Dáta: SHMÚ open data</text>
  <text x="${W - 48}" y="${H - 40}" text-anchor="end" fill="#94a3b8" font-family="Inter" font-weight="700" font-size="16">swsko.sk</text>
</svg>`;
}

/** Vygeneruje PNG grafiku (server) pre nočné minimá alebo denné maximá. */
export async function renderTempWindowPng(
  data: WindowExtremes,
  origin: string,
): Promise<Uint8Array> {
  const base = origin.replace(/\/$/, "");
  const [geo, logo, f400, f700, f900] = await Promise.all([
    fetch(`${base}/data/sk-districts.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
    fetchImage(`${base}${logoAsset.url}`),
    loadFont(400),
    loadFont(700),
    loadFont(900),
  ]);

  const night = data.mode === "night";
  const accent = color(night ? "#38bdf8" : "#fb923c");
  const white = color("#f8fafc");
  const muted = color("#94a3b8");
  const mapBox = { x: 48, y: 200, w: W - 96, h: 620 };
  const project = makeProjection(geo, mapBox);

  const r = new Raster(W, H);
  r.linearGradientY(0, 0, W, H, [
    { at: 0, color: color("#111c2e") },
    { at: 0.55, color: color("#0b1220") },
    { at: 1, color: color("#070b14") },
  ]);

  // okresy
  const land = color("#2b3d59", 0.85);
  const border = color("rgba(148,163,184,0.35)");
  for (const f of geo.features) {
    for (const ring of polygonsOf(f)) {
      const pts = (ring as [number, number][]).map(([lon, lat]) => project(lon, lat));
      if (pts.length < 3) continue;
      r.fillPolygons([pts], land);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        r.fillPolygons(
          [
            [
              [a[0], a[1]],
              [b[0], b[1]],
              [b[0] + 1, b[1] + 1],
              [a[0] + 1, a[1] + 1],
            ],
          ],
          border,
        );
      }
    }
  }

  // hlavička
  if (logo) r.drawImage(logo, 48, 46, 72, 72);
  const hx = logo ? 136 : 48;
  drawText(r, f700, "Severe Weather Slovakia", hx, 82, { size: 26, color: white });
  drawText(r, f400, night ? "Teplota vzduchu v noci" : "Teplota vzduchu cez deň", hx, 108, {
    size: 17,
    color: muted,
  });
  drawText(r, f900, night ? "Nočné minimá" : "Denné maximá", 48, 158, {
    size: 40,
    color: white,
  });
  const subtitle = `${fmtDate(data.from)} ${fmtTime(data.from)} – ${fmtDate(data.to)} ${fmtTime(data.to)} · ${data.stations.length} staníc`;
  drawText(r, f700, subtitle, 48, 184, { size: 17, color: accent });

  // štítky staníc
  const placed: Array<{ x: number; y: number }> = [];
  for (const s of data.stations) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    if (placed.some((p) => Math.abs(p.x - px) < 50 && Math.abs(p.y - py) < 22)) continue;
    placed.push({ x: px, y: py });
    const label = `${s.temp.toFixed(1)}°`;
    const bw = label.length * 10 + 16;
    r.fillRect(px - bw / 2, py - 12, bw, 24, color("rgba(7,11,20,0.82)"), 12);
    r.strokeRect(px - bw / 2, py - 12, bw, 24, color("rgba(255,255,255,0.14)"), 12, 1);
    drawText(r, f700, label, px, py + 5, {
      size: 16,
      color: color(tempColor(s.temp)),
      align: "center",
    });
  }

  // karty s extrémami
  const sorted = [...data.stations].sort((a, b) => b.temp - a.temp);
  const warmest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const cardY = mapBox.y + mapBox.h + 32;
  const cardW = (W - 96 - 20) / 2;
  const cardH = 176;

  const drawCard = (x: number, label: string, station: WindowStation) => {
    const c = color(tempColor(station.temp));
    r.fillRect(x, cardY, cardW, cardH, color("rgba(15,23,42,0.62)"), 18);
    r.strokeRect(x, cardY, cardW, cardH, color("rgba(255,255,255,0.09)"), 18, 1);
    r.fillRect(x, cardY, 6, cardH, c, 3);
    drawText(r, f700, label.toUpperCase(), x + 26, cardY + 38, {
      size: 15,
      color: c,
      letterSpacing: 1.5,
    });
    drawText(r, f900, `${station.temp.toFixed(1)} °C`, x + 26, cardY + 96, {
      size: 54,
      color: white,
    });
    drawText(r, f700, station.name, x + 26, cardY + 128, { size: 22, color: white });
    drawText(r, f400, `o ${fmtTime(station.time)}`, x + 26, cardY + 154, {
      size: 16,
      color: muted,
    });
  };

  if (coldest) {
    drawCard(48, night ? "Najchladnejšie v noci" : "Najnižšie denné maximum", coldest);
  }
  if (warmest && warmest !== coldest) {
    drawCard(48 + cardW + 20, night ? "Najteplejšie v noci" : "Najvyššia denná teplota", warmest);
  }

  drawText(r, f400, "Dáta: SHMÚ open data", 48, H - 40, { size: 16, color: muted });
  drawText(r, f700, "swsko.sk", W - 48, H - 40, {
    size: 16,
    color: muted,
    align: "right",
  });

  return r.toPng();
}
