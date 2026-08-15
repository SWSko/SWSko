/**
 * Serverová detekcia zrážok z radarovej mozaiky RainViewer.
 * Dlaždice sa dekódujú bez canvasu (fast-png), pixely sa klasifikujú
 * rovnakou paletou ako na mape zrážok a agregujú podľa okresov.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { decode as decodePng } from "fast-png";
import type { Database } from "@/integrations/supabase/types";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { classifyPrecipPixel } from "./precip-field";

type AdminClient = SupabaseClient<Database>;

const ZOOM = 7;
const TILE = 256;
/** krok vzorkovania dlaždice v pixeloch */
const STEP = 4;
const BBOX = { minLat: 47.5, maxLat: 49.8, minLon: 16.6, maxLon: 22.8 };
/** jedno automatické hlásenie o daždi na okres za 45 minút */
const RAIN_COOLDOWN_MS = 45 * 60 * 1000;
/** minimálny počet vzoriek (level ≥ 2) nad okresom, aby sme dážď hlásili */
const MIN_SAMPLES = 20;
/** ignorujeme najslabšie echo (level 1) – býva to virga, hmla či clutter, nie dážď na zemi */
const MIN_LEVEL = 2;
/** koľko vzoriek musí mať aspoň mierny dážď (level ≥ 3), aby sme jav potvrdili */
const MODERATE_MIN_SAMPLES = 6;
/** koľko vzoriek musí mať silné jadro, aby išlo o prívalový dážď */
const HEAVY_MIN_SAMPLES = 10;

function lonToPx(lon: number): number {
  return ((lon + 180) / 360) * TILE * 2 ** ZOOM;
}
function latToPx(lat: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** ZOOM;
}
function pxToLon(px: number): number {
  return (px / (TILE * 2 ** ZOOM)) * 360 - 180;
}
function pxToLat(py: number): number {
  const n = Math.PI - 2 * Math.PI * (py / (TILE * 2 ** ZOOM));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

type Sample = { lat: number; lon: number; level: number };

/** Stiahne najnovší snímok a vráti vzorky pixelov so zrážkami nad výrezom SR. */
async function fetchPrecipSamples(): Promise<Sample[]> {
  const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
  if (!res.ok) return [];
  const maps = (await res.json()) as {
    host: string;
    radar?: { past?: { time: number; path: string }[] };
  };
  const past = maps.radar?.past ?? [];
  if (!past.length) return [];
  const frame = past[past.length - 1];

  const x0 = Math.floor(lonToPx(BBOX.minLon) / TILE);
  const x1 = Math.floor(lonToPx(BBOX.maxLon) / TILE);
  const y0 = Math.floor(latToPx(BBOX.maxLat) / TILE);
  const y1 = Math.floor(latToPx(BBOX.minLat) / TILE);

  const jobs: Promise<Sample[]>[] = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const url = `${maps.host}${frame.path}/${TILE}/${ZOOM}/${tx}/${ty}/2/0_0.png`;
      jobs.push(
        (async () => {
          const out: Sample[] = [];
          try {
            const r = await fetch(url);
            if (!r.ok) return out;
            const img = decodePng(new Uint8Array(await r.arrayBuffer()));
            const ch = img.channels;
            const data = img.data as Uint8Array | Uint16Array;
            for (let py = 0; py < img.height; py += STEP) {
              for (let px = 0; px < img.width; px += STEP) {
                const i = (py * img.width + px) * ch;
                const rr = Number(data[i]);
                const gg = ch >= 3 ? Number(data[i + 1]) : rr;
                const bb = ch >= 3 ? Number(data[i + 2]) : rr;
                const aa = ch === 4 ? Number(data[i + 3]) : ch === 2 ? Number(data[i + 1]) : 255;
                const level = classifyPrecipPixel(rr, gg, bb, aa);
                if (!level) continue;
                out.push({
                  lat: pxToLat(ty * TILE + py),
                  lon: pxToLon(tx * TILE + px),
                  level,
                });
              }
            }
          } catch {
            /* preskoč chybnú dlaždicu */
          }
          return out;
        })(),
      );
    }
  }
  return (await Promise.all(jobs)).flat();
}

/**
 * Vytvorí automatické hlásenie „Dážď“ (resp. „Prívalový dážď“) pre okresy,
 * nad ktorými radar zaznamenal súvislé zrážky.
 */
export async function detectPrecip(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ samples: number; okresy: number; alerts: number; cleared: number }> {
  const samples = await fetchPrecipSamples();
  if (!samples.length) {
    const cleared = await clearStaleRain(supabaseAdmin, new Set<string>());
    return { samples: 0, okresy: 0, alerts: 0, cleared };
  }

  const districts = await loadDistricts(origin);
  const tally = new Map<
    string,
    { count: number; moderate: number; heavy: number; maxLevel: number; lat: number; lon: number }
  >();
  for (const s of samples) {
    if (s.level < MIN_LEVEL) continue;
    const okres = resolveOkres(districts, s.lat, s.lon);
    if (!okres) continue;
    const prev = tally.get(okres) ?? { count: 0, moderate: 0, heavy: 0, maxLevel: 0, lat: 0, lon: 0 };
    prev.count += 1;
    if (s.level >= 3) prev.moderate += 1;
    if (s.level >= 4) prev.heavy += 1;
    prev.maxLevel = Math.max(prev.maxLevel, s.level);
    prev.lat += s.lat;
    prev.lon += s.lon;
    tally.set(okres, prev);
  }

  const hits = [...tally.entries()].filter(
    ([, v]) => v.count >= MIN_SAMPLES && v.moderate >= MODERATE_MIN_SAMPLES,
  );
  const raining = new Set(hits.map(([okres]) => okres));
  const cleared = await clearStaleRain(supabaseAdmin, raining);
  if (!hits.length) return { samples: samples.length, okresy: 0, alerts: 0, cleared };

  const cooldownSince = new Date(Date.now() - RAIN_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .in("typ_javu", ["Dážď", "Prívalový dážď"])
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  let alerts = 0;
  for (const [okres, v] of hits) {
    if (blocked.has(okres)) continue;
    const heavy = v.heavy >= HEAVY_MIN_SAMPLES;
    const typ = heavy ? "Prívalový dážď" : "Dážď";
    const text = heavy
      ? `Radar zaznamenal intenzívne zrážky nad okresom ${okres}.`
      : `Radar zaznamenal zrážky nad okresom ${okres}.`;
    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          typ_javu: typ,
          lokalita: okres,
          okres,
          text_hlasenia: text,
          author_id: null,
          author_name: "SWS",
          lat: v.lat / v.count,
          lon: v.lon / v.count,
          is_auto: true,
          auto_key: `dazd:${okres}:${Math.floor(Date.now() / RAIN_COOLDOWN_MS)}`,
        },
        { onConflict: "auto_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(`Precip report insert failed for ${okres}: ${error.message}`);
    if (!inserted?.length) continue;
    blocked.add(okres);
    alerts++;
  }

  return { samples: samples.length, okresy: hits.length, alerts, cleared };
}

/** minimálny vek automatického hlásenia, kým ho smieme zmazať (aby nebliklo) */
const CLEAR_GRACE_MS = 5 * 60 * 1000;

/**
 * Zmaže automatické hlásenia o daždi v okresoch, kde radar už zrážky nevidí,
 * takže hlásenie zmizne z mapy skôr než po štandardných 45 minútach.
 */
async function clearStaleRain(
  supabaseAdmin: AdminClient,
  raining: Set<string>,
): Promise<number> {
  const { data } = await supabaseAdmin
    .from("reports")
    .select("id, okres")
    .eq("is_auto", true)
    .in("typ_javu", ["Dážď", "Prívalový dážď"])
    .lt("created_at", new Date(Date.now() - CLEAR_GRACE_MS).toISOString());
  const stale = (data ?? []).filter((r) => !r.okres || !raining.has(r.okres)).map((r) => r.id);
  if (!stale.length) return 0;
  await supabaseAdmin.from("reports").delete().in("id", stale);
  return stale.length;
}
