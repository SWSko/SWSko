/**
 * Serverový SVG render mapy hlásení (okresy zafarbené podľa dominantného javu)
 * prevedený na PNG — používa sa pri automatickom zdieľaní na Facebook.
 */
import type { Feature, FeatureCollection, Position } from "geojson";
import { svgToPng } from "@/lib/svg-render.server";
import { styleForJav } from "@/lib/jav-style";
import { radiusKmForJav, FALLBACK_RADIUS_KM } from "@/lib/report-extent";
import logoAsset from "@/assets/logo.png.asset.json";

const W = 1200;
const MAP_H = 600;

export type OkresSummary = {
  okres: string;
  jav: string;
  count: number;
  newest: string;
  temp: number | null;
  gust: number | null;
  /** konkrétne miesta (obce/stanice) hlásení v okrese */
  miesta?: string[];
};

/** konkrétne miesto hlásenia — kreslí sa presná plocha dosahu javu */
export type ReportPoint = {
  lat: number;
  lon: number;
  jav: string;
  /** true, ak ide len o ťažisko okresu (hlásenie bez súradníc) */
  approx?: boolean;
};

export type ReportsImageData = {
  okresy: OkresSummary[];
  points?: ReportPoint[];
  reports: number;
  windowMinutes: number;
  generatedAt: string;
};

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

function centroid(feature: Feature, project: (lon: number, lat: number) => [number, number]) {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const ring of polygonsOf(feature)) {
    for (const [lon, lat] of ring as [number, number][]) {
      const [px, py] = project(lon, lat);
      sx += px;
      sy += py;
      n += 1;
    }
  }
  return n ? ([sx / n, sy / n] as [number, number]) : null;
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

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^okres\s+/, "")
    .replace(/[\s-]+/g, "")
    .trim();
}

export async function buildReportsSvg(data: ReportsImageData, origin: string): Promise<string> {
  const base = origin.replace(/\/$/, "");
  const [geo, logo] = await Promise.all([
    fetch(`${base}/data/sk-districts.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
    fetchDataUrl(`${base}${logoAsset.url}`),
  ]);

  const byOkres = new Map(data.okresy.map((o) => [normalize(o.okres), o]));
  const mapBox = { x: 48, y: 196, w: W - 96, h: MAP_H };
  const project = makeProjection(geo, mapBox);

  const paths: string[] = [];
  const marks: string[] = [];
  const placed: { x: number; y: number; name: string; jav: string }[] = [];
  for (const f of geo.features) {
    const name = (f.properties?.["name"] as string | undefined) ?? "";
    const hit = byOkres.get(normalize(name));
    // okresy sú len podklad — jav sa kreslí presnou plochou navrch
    const color = "#2b3d59";
    const d = polygonsOf(f)
      .map((ring) => {
        const pts = (ring as [number, number][]).map(([lon, lat]) => {
          const [px, py] = project(lon, lat);
          return `${px.toFixed(1)},${py.toFixed(1)}`;
        });
        return `M${pts.join("L")}Z`;
      })
      .join(" ");
    paths.push(
      `<path d="${d}" fill="${color}" fill-opacity="0.55" stroke="rgba(148,163,184,${hit ? 0.6 : 0.3})" stroke-width="${hit ? 1.4 : 1}"/>`,
    );
    if (hit) {
      const c = centroid(f, project);
      if (c) placed.push({ x: c[0], y: c[1], name, jav: hit.jav });
    }
  }

  // plochy dosahu javov okolo miesta hlásenia
  const areas: string[] = [];
  for (const p of data.points ?? []) {
    const [px, py] = project(p.lon, p.lat);
    const [, py10] = project(p.lon, p.lat + 0.09); // ~10 km na sever
    const pxPerKm = Math.abs(py10 - py) / 10;
    const km = p.approx ? FALLBACK_RADIUS_KM : radiusKmForJav(p.jav);
    const r = Math.max(5, km * pxPerKm);
    const color = styleForJav(p.jav).color;
    areas.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity="${p.approx ? 0.16 : 0.38}" stroke="${color}" stroke-opacity="0.85" stroke-width="1.5"/>`,
    );
  }
  paths.push(...areas);

  // popisky okresov — pri veľkom počte zabraňujeme prekrytiu (kolízne body → bodka)
  placed.sort((a, b) => a.y - b.y || a.x - b.x);
  const taken: { x: number; y: number; w: number }[] = [];
  for (const p of placed) {
    const label = esc(p.name);
    const bw = label.length * 8.2 + 18;
    const collides = taken.some(
      (t) => Math.abs(t.y - p.y) < 28 && Math.abs(t.x - p.x) < (t.w + bw) / 2 + 6,
    );
    if (collides) {
      marks.push(
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="7" fill="${styleForJav(p.jav).color}" stroke="rgba(7,11,20,0.85)" stroke-width="2"/>`,
      );
      continue;
    }
    taken.push({ x: p.x, y: p.y, w: bw });
    marks.push(
      `<g><rect x="${(p.x - bw / 2).toFixed(1)}" y="${(p.y - 13).toFixed(1)}" width="${bw.toFixed(1)}" height="26" rx="13" fill="rgba(7,11,20,0.82)" stroke="${styleForJav(p.jav).color}" stroke-width="1.2"/>` +
        `<text x="${p.x.toFixed(1)}" y="${(p.y + 5).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="14">${label}</text></g>`,
    );
  }

  // legenda javov
  const javCounts = new Map<string, number>();
  for (const o of data.okresy) javCounts.set(o.jav, (javCounts.get(o.jav) ?? 0) + 1);
  const legend = [...javCounts.entries()].sort((a, b) => b[1] - a[1]);
  const legendY = mapBox.y + mapBox.h + 34;
  let lx = 48;
  let legendLine = 0;
  const legendItems = legend
    .map(([jav, count]) => {
      const w = jav.length * 9 + 74;
      if (lx + w > W - 48) {
        lx = 48;
        legendLine += 1;
      }
      const y = legendY + legendLine * 48;
      const item =
        `<g><rect x="${lx}" y="${y}" width="${w}" height="38" rx="19" fill="rgba(15,23,42,0.62)" stroke="rgba(255,255,255,0.09)"/>` +
        `<circle cx="${lx + 22}" cy="${y + 19}" r="8" fill="${styleForJav(jav).color}"/>` +
        `<text x="${lx + 38}" y="${y + 25}" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="16">${esc(jav)} · ${count}</text></g>`;
      lx += w + 12;
      return item;
    })
    .join("");
  const legendBottom = legendY + legendLine * 48 + 38;

  // zoznam okresov s hodnotami — pri väčšom počte dva stĺpce
  const rowsY = legendBottom + 40;
  const MAX_ROWS = 24;
  const shown = data.okresy.slice(0, MAX_ROWS);
  const twoCols = shown.length > 8;
  const perCol = twoCols ? Math.ceil(shown.length / 2) : shown.length;
  const colW = twoCols ? (W - 96 - 24) / 2 : W - 96;
  const rowH = twoCols ? 30 : 34;
  const rows = shown
    .map((o, i) => {
      const col = twoCols && i >= perCol ? 1 : 0;
      const x0 = 48 + col * (colW + 24);
      const y = rowsY + (i - col * perCol) * rowH;
      const vals = [
        o.temp != null ? `${o.temp.toFixed(1)} °C` : null,
        o.gust != null ? `${Math.round(o.gust * 3.6)} km/h` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      const fs = twoCols ? 15 : 17;
      const miesta = (o.miesta ?? []).slice(0, 2).join(", ");
      const extra = (o.miesta?.length ?? 0) > 2 ? ` +${(o.miesta?.length ?? 0) - 2}` : "";
      const mid = miesta ? `${miesta}${extra} · ${o.jav}` : `${o.jav} · ${fmtTime(o.newest)}`;
      return (
        `<g><circle cx="${x0 + 10}" cy="${y - 5}" r="6" fill="${styleForJav(o.jav).color}"/>` +
        `<text x="${x0 + 28}" y="${y}" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="${fs}">${esc(o.okres)}</text>` +
        `<text x="${x0 + colW * 0.44}" y="${y}" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="${fs - 1}">${esc(mid)}</text>` +
        `<text x="${x0 + colW}" y="${y}" text-anchor="end" fill="#94a3b8" font-family="Inter" font-weight="700" font-size="${fs - 1}">${esc(vals)}</text></g>`
      );
    })
    .join("");
  const rest = data.okresy.length - shown.length;
  const rowsBottom = rowsY + perCol * rowH;
  const moreLine = rest > 0
    ? `<text x="48" y="${rowsBottom + 10}" fill="#5dade2" font-family="Inter" font-weight="700" font-size="15">+ ${rest} ďalších okresov — celý zoznam na swsko.sk/hlasenia</text>`
    : "";
  const H = Math.max(1200, Math.round(rowsBottom + (rest > 0 ? 34 : 10) + 74));

  const subtitle = `${data.okresy.length} okresov · ${data.reports} hlásení · posledných ${data.windowMinutes} min · ${fmtTime(data.generatedAt)}`;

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
  <text x="${logo ? 136 : 48}" y="108" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="17">Mapa hlásení</text>
  <text x="48" y="158" fill="#f8fafc" font-family="Inter" font-weight="900" font-size="40">Prehľad aktuálnych hlásení</text>
  <text x="48" y="184" fill="#5dade2" font-family="Inter" font-weight="700" font-size="17">${esc(subtitle)}</text>
  ${paths.join("")}
  ${marks.join("")}
  ${legendItems}
  ${rows}
  ${moreLine}
  <text x="48" y="${H - 40}" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="16">Hlásenia používateľov a automatická detekcia</text>
  <text x="${W - 48}" y="${H - 40}" text-anchor="end" fill="#94a3b8" font-family="Inter" font-weight="700" font-size="16">swsko.sk</text>
</svg>`;
}

export async function renderReportsPng(
  data: ReportsImageData,
  origin: string,
): Promise<Uint8Array> {
  return svgToPng(await buildReportsSvg(data, origin), W, origin);
}
