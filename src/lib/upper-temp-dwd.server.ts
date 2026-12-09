import type { UpperLevel, UpperTempData } from "@/lib/upper-temp";
import { GridPendingError } from "@/lib/upper-temp.server";

/**
 * ICON (DWD) priamo z WCS služby DWD – bez limitov Open-Meteo.
 * Každý snímok = teplota + geopotenciál hladiny + tlak pri zemi v mriežke 1°.
 * Snímky sa ukladajú do weather_data_cache a doťahujú postupne (limit podpožiadaviek Workera).
 */
const WCS = "https://maps.dwd.de/geoserver/dwd/wcs";
const BOX = { s: 31.5, n: 72.5, w: -24.5, e: 44.5 };
const STEP_H = 3;
const HOURS = 72;
const MAX_FRAMES_PER_CALL = 8;
const FRAME_FRESH_MS = 6 * 60 * 60_000;

type Grid = { lats: number[]; lons: number[]; values: (number | null)[] };
type Frame = {
  t: (number | null)[];
  gh: (number | null)[];
  p: (number | null)[];
  lats: number[];
  lons: number[];
};

let timesCache: { at: number; times: Set<string> } | null = null;

/** Časy, ktoré má DWD pre ICON na tlakových hladinách (ISO bez milisekúnd). */
async function availableTimes(): Promise<Set<string>> {
  if (timesCache && Date.now() - timesCache.at < 10 * 60_000) return timesCache.times;
  const url = `${WCS}?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=dwd__Icon_reg025_fd_pl_T`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`DWD ${res.status}`);
  const xml = await res.text();
  const times = new Set(
    [...xml.matchAll(/<gml:timePosition>([^<]+)<\/gml:timePosition>/g)].map((m) =>
      m[1].slice(0, 16),
    ),
  );
  timesCache = { at: Date.now(), times };
  return times;
}

/** Odpoveď WCS vo formáte text/plain → mriežka (riadky z juhu na sever). */
export function parseWcsText(text: string, scale = 1): Grid {
  const b = text.match(/GeneralBounds\[\(([-\d.]+), ([-\d.]+)\), \(([-\d.]+), ([-\d.]+)\)\]/);
  const band = text.indexOf("Band 0:");
  if (!b || band < 0) throw new Error("DWD: neočakávaná odpoveď");
  const [w, s, e, n] = b.slice(1).map(Number);
  const rows = text
    .slice(band + 7)
    .trim()
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) =>
      r.split(/\s+/).map((v) => {
        const x = Number(v);
        return Number.isFinite(x) && Math.abs(x) < 1e6 ? Math.round((x / scale) * 10) / 10 : null;
      }),
    );
  const ny = rows.length;
  const nx = rows[0]?.length ?? 0;
  if (!ny || !nx || rows.some((r) => r.length !== nx)) throw new Error("DWD: neúplná mriežka");
  const dy = (n - s) / ny;
  const dx = (e - w) / nx;
  return {
    lats: Array.from({ length: ny }, (_, i) => Math.round((s + (i + 0.5) * dy) * 1000) / 1000),
    lons: Array.from({ length: nx }, (_, i) => Math.round((w + (i + 0.5) * dx) * 1000) / 1000),
    values: rows.reverse().flat(),
  };
}

async function coverage(id: string, time: string, level?: number): Promise<Grid> {
  const sub = [
    `subset=Lat(${BOX.s},${BOX.n})`,
    `subset=Long(${BOX.w},${BOX.e})`,
    ...(level ? [`subset=elevation(${level})`] : []),
    `subset=time("${time}:00.000Z")`,
  ].join("&");
  const url = `${WCS}?service=WCS&version=2.0.1&request=GetCoverage&coverageId=${id}&${sub}&SCALEFACTOR=0.25&format=text/plain`;
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`DWD ${res.status}`);
  return parseWcsText(await res.text());
}

async function fetchFrame(level: UpperLevel, time: string): Promise<Frame> {
  const [t, gh, p] = await Promise.all([
    coverage("dwd__Icon_reg025_fd_pl_T", time, level),
    coverage("dwd__Icon_reg025_fd_pl_GH", time, level),
    coverage("dwd__Icon_reg025_fd_sl_PMSL", time),
  ]);
  return { t: t.values, gh: gh.values, p: p.values, lats: t.lats, lons: t.lons };
}

export async function loadIconDwd(level: UpperLevel): Promise<UpperTempData> {
  const nowHour = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const startMs = nowHour - (new Date(nowHour).getUTCHours() % STEP_H) * 3_600_000;
  const available = await availableTimes();
  const wanted: string[] = [];
  for (let h = 0; h <= HOURS; h += STEP_H) {
    const iso = new Date(startMs + h * 3_600_000).toISOString().slice(0, 16);
    if (!available.has(iso)) break;
    wanted.push(iso);
  }
  if (!wanted.length) throw new Error("DWD zatiaľ nemá aktuálny beh ICON");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const keys = wanted.map((t) => `upper-icon-dwd-${level}-${t}`);
  const { data: rows, error } = await supabaseAdmin
    .from("weather_data_cache")
    .select("cache_key,payload,fetched_at")
    .in("cache_key", keys);
  if (error) throw new Error("Uložené dáta modelu sa nepodarilo načítať.");
  const stored = new Map(
    (rows ?? []).map((r) => [
      r.cache_key as string,
      r as unknown as { payload: Frame; fetched_at: string },
    ]),
  );

  // chýbajúce snímky najprv, potom zastarané (nový beh ICON)
  const missing = keys.filter((k) => !stored.has(k));
  const stale = keys.filter(
    (k) => stored.has(k) && Date.now() - Date.parse(stored.get(k)!.fetched_at) > FRAME_FRESH_MS,
  );
  const todo = [...missing, ...stale].slice(0, MAX_FRAMES_PER_CALL);
  const now = new Date().toISOString();
  const fetched = await Promise.all(
    todo.map(async (key) => {
      try {
        const frame = await fetchFrame(level, wanted[keys.indexOf(key)]);
        return { cache_key: key, payload: frame as never, fetched_at: now, updated_at: now };
      } catch {
        return null;
      }
    }),
  );
  const ok = fetched.filter((r): r is NonNullable<typeof r> => r !== null);
  if (ok.length) {
    await supabaseAdmin.from("weather_data_cache").upsert(ok);
    for (const r of ok)
      stored.set(r.cache_key, { payload: r.payload as unknown as Frame, fetched_at: now });
  }

  const ready = keys.filter((k) => stored.has(k)).length;
  if (ready < keys.length)
    throw new GridPendingError(`Pripravujem dáta ICON (${ready}/${keys.length})`);

  const frames = keys.map((k) => stored.get(k)!.payload);
  const first = frames[0];
  return {
    model: "icon",
    level,
    lats: first.lats,
    lons: first.lons,
    times: wanted.map((t) => `${t}:00Z`),
    values: frames.map((f) => f.t),
    gph: frames.map((f) => f.gh),
    mslp: frames.map((f) => f.p),
    generatedAt: now,
    fetchedAt: new Date(
      Math.min(...keys.map((k) => Date.parse(stored.get(k)!.fetched_at))),
    ).toISOString(),
  };
}
