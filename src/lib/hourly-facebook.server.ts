import { allRows } from "@/lib/all-rows";
import { SNOW_JAV } from "./snow";
/**
 * Hodinový príspevok na Facebook: vždy radar a mapa hlásení, pri búrke aj
 * mapa bleskov — všetko v jednom príspevku s krátkym textom.
 */
import {
  commentOnFacebookPost,
  getFacebookCredentials,
  publishMultiPhotoPost,
} from "@/lib/facebook.server";
import { LIGHTNING_WINDOW_MS } from "@/lib/lightning-constants";
import { WIND_LEVELS, toKmh } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import { regionAccusative, regionsForOkresy } from "@/lib/sk-regions";

/** hlásenia sa počítajú za poslednú hodinu */
const REPORTS_WINDOW_MIN = 60;
/** od koľkých zasiahnutých okresov spomenieme hlásenia v texte */
export const MIN_OKRESY = 5;
/** minimálny počet hlásení (ručných aj automatických), inak sa nepubliku­je */
export const MIN_REPORTS = 5;
/** koľko výbojov v okrese považujeme za búrku */
const STORM_MIN_STRIKES = 3;

export type HourlyPostResult = {
  posted: boolean;
  okresy: number;
  storms: number;
  windOkresy: number;
  postId?: string;
  reason?: string;
};

function fmtParts(d: Date): { date: string; time: string } {
  return {
    date: d.toLocaleDateString("sk-SK", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "Europe/Bratislava",
    }),
    time: d.toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Bratislava",
    }),
  };
}

export type HourlySituation = {
  /** okresy s hlásením za poslednú hodinu */
  reportOkresy: string[];
  /** celkový počet hlásení za poslednú hodinu (ručné aj automatické) */
  reportCount: number;
  /** dominantné javy podľa počtu okresov */
  javy: { jav: string; okresy: string[] }[];
  /** javy podľa počtu hlásení */
  javCounts: { jav: string; count: number }[];
  /** farba okresu podľa dominantného javu (pre mapu hlásení) */
  okresFill: Record<string, string>;
  /** okresy s búrkou (aspoň 3 výboje za 15 minút) */
  stormOkresy: string[];
  /** súradnice výbojov pre mapu bleskov */
  strikes: { lat: number; lon: number }[];
  /** okresy so silným vetrom aspoň druhého (oranžového) stupňa */
  windOkresy: { okres: string; kmh: number }[];
  /** oblasti Slovenska so zrážkami (podľa hlásení dažďa) */
  precipRegions: string[];
  /** najvyššia aktuálna teplota */
  tempMax: { name: string; temp: number } | null;
  /** najnižšia aktuálna teplota */
  tempMin: { name: string; temp: number } | null;
};

/** typy javov, ktoré považujeme za zrážky */
const RAIN_JAVY = ["Dážď", "Silný dážď", "Prívalový dážď"];

/** Zozbiera aktuálnu situáciu — hlásenia, búrky, vietor. */
export async function collectSituation(_origin?: string): Promise<HourlySituation> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - REPORTS_WINDOW_MIN * 60_000).toISOString();
  const strikesSince = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();

  const [reportsRes, strikesRes, gusts, readings] = await Promise.all([
    supabaseAdmin
      .from("reports")
      .select("typ_javu, okres, created_at")
      .neq("typ_javu", SNOW_JAV)
      .gte("created_at", since)
      .not("okres", "is", null)
      .order("created_at", { ascending: false })
      .limit(1000),
    allRows((from, to) =>
      supabaseAdmin
        .from("lightning_strikes")
        .select("okres, lat, lon")
        .gte("struck_at", strikesSince)
        .order("struck_at", { ascending: false })
        .order("id")
        .range(from, to),
    )
      .then((data) => ({ data }))
      .catch(() => ({ data: [] })),
    import("@/lib/shmu-wind.server").then((m) => m.fetchLatestGusts()).catch(() => []),
    import("@/lib/shmu-current.server").then((m) => m.fetchShmuReadings()).catch(() => []),
  ]);

  const javMap = new Map<string, Set<string>>();
  const javCountMap = new Map<string, number>();
  const reportOkresy = new Set<string>();
  const okresJav = new Map<string, string>();
  for (const r of reportsRes.data ?? []) {
    const okres = r.okres as string;
    reportOkresy.add(okres);
    if (!okresJav.has(okres)) okresJav.set(okres, r.typ_javu);
    const set = javMap.get(r.typ_javu) ?? new Set<string>();
    set.add(okres);
    javMap.set(r.typ_javu, set);
    javCountMap.set(r.typ_javu, (javCountMap.get(r.typ_javu) ?? 0) + 1);
  }
  const okresFill: Record<string, string> = {};
  for (const [okres, jav] of okresJav) okresFill[okres] = styleForJav(jav).color;

  const strikeCounts = new Map<string, number>();
  const strikes: { lat: number; lon: number }[] = [];
  for (const s of strikesRes.data ?? []) {
    strikes.push({ lat: s.lat, lon: s.lon });
    const okres = s.okres;
    if (!okres) continue;
    strikeCounts.set(okres, (strikeCounts.get(okres) ?? 0) + 1);
  }

  const stormOkresy = [...strikeCounts.entries()]
    .filter(([, n]) => n >= STORM_MIN_STRIKES)
    .sort((a, b) => b[1] - a[1])
    .map(([okres]) => okres);

  // vietor — aspoň oranžový (druhý) stupeň
  let windOkresy: { okres: string; kmh: number }[] = [];
  const strong = gusts.filter((g) => g.gust >= WIND_LEVELS.warning);
  if (strong.length) {
    // v texte uvádzame konkrétnu lokalitu (stanicu), nie okres
    const best = new Map<string, number>();
    for (const g of strong) {
      best.set(g.name, Math.max(best.get(g.name) ?? 0, g.gust));
    }
    windOkresy = [...best.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([okres, ms]) => ({ okres, kmh: toKmh(ms) }));
  }

  // oblasti so zrážkami podľa hlásení dažďa (ručných aj automatických)
  const rainOkresy = new Set<string>();
  for (const r of reportsRes.data ?? []) {
    if (RAIN_JAVY.includes(r.typ_javu) && r.okres) rainOkresy.add(r.okres);
  }
  const precipRegions = regionsForOkresy([...rainOkresy]);

  // aktuálne teplotné extrémy zo staníc SHMÚ
  let tempMax: { name: string; temp: number } | null = null;
  let tempMin: { name: string; temp: number } | null = null;
  const { isExcludedFromTemp } = await import("@/lib/shmu-stations");
  for (const r of readings) {
    if (typeof r.temp !== "number") continue;
    if (isExcludedFromTemp(r.name)) continue;
    if (!tempMax || r.temp > tempMax.temp) tempMax = { name: r.name, temp: r.temp };
    if (!tempMin || r.temp < tempMin.temp) tempMin = { name: r.name, temp: r.temp };
  }

  return {
    precipRegions,
    tempMax,
    tempMin,
    reportOkresy: [...reportOkresy],
    reportCount: reportsRes.data?.length ?? 0,
    javy: [...javMap.entries()]
      .map(([jav, set]) => ({ jav, okresy: [...set] }))
      .sort((a, b) => b.okresy.length - a.okresy.length),
    javCounts: [...javCountMap.entries()]
      .map(([jav, count]) => ({ jav, count }))
      .sort((a, b) => b.count - a.count),
    okresFill,
    stormOkresy,
    strikes,
    windOkresy,
  };
}

/** Zostaví text príspevku — dátum, čas a krátke odstavce o situácii. */
export function buildCaption(s: HourlySituation, now = new Date()): string {
  const { date, time } = fmtParts(now);
  const blocks: string[] = [`📅 ${date}\n🕐 ${time}`];

  if (s.stormOkresy.length) {
    const list = s.stormOkresy.slice(0, 5);
    blocks.push(
      list.length === 1
        ? `⛈️ Najaktívnejšia búrka je v okrese ${list[0]}.`
        : `⛈️ Najaktívnejšie búrky sú v okresoch ${joinSk(list)}.`,
    );
  }

  if (s.precipRegions.length) {
    const list = s.precipRegions.slice(0, 5).map(regionAccusative);
    blocks.push(`🌧️ Zrážky zasahujú ${joinSk(list)}.`);
  }

  if (s.tempMax || s.tempMin) {
    const parts: string[] = [];
    if (s.tempMax) parts.push(`najteplejšie ${s.tempMax.name} ${fmtTemp(s.tempMax.temp)}`);
    if (s.tempMin) parts.push(`najchladnejšie ${s.tempMin.name} ${fmtTemp(s.tempMin.temp)}`);
    blocks.push(`🌡️ Teplota vzduchu: ${parts.join(", ")}.`);
  }

  if (s.windOkresy.length) {
    const top = s.windOkresy.slice(0, 3);
    const wind = top.map((w) => `${w.okres} ${w.kmh} km/h`).join(", ");
    blocks.push(
      top.length === 1
        ? `💨 Najvyšší náraz vetra: ${wind}.`
        : `💨 Najvyššie nárazy vetra: ${wind}.`,
    );
  }

  if (s.javCounts.length) {
    const top = s.javCounts.slice(0, 4);
    const list = top.map((j) => `${j.jav} ${j.count} ${plural(j.count)}`).join(", ");
    blocks.push(
      top.length === 1
        ? `📣 Najčastejšie hlásenie: ${list}. Viac informácií v našich mapách.`
        : `📣 Najčastejšie hlásenia: ${list}. Viac informácií v našich mapách.`,
    );
  }

  blocks.push("✍️ SWS");
  blocks.push("Zdroj: www.swsko.sk, SHMÚ");

  return blocks.join("\n\n");
}

function fmtTemp(t: number): string {
  return `${t.toFixed(1).replace(".", ",")} °C`;
}

function plural(n: number): string {
  if (n === 1) return "hlásenie";
  if (n >= 2 && n <= 4) return "hlásenia";
  return "hlásení";
}

function joinSk(list: string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} a ${list[list.length - 1]}`;
}

export type HourlyPhoto = { png: Uint8Array; filename: string; label: string };

/**
 * Vygeneruje sadu obrázkov — vždy radar a hlásenia, pri búrke aj blesky.
 * Používa presne ten istý renderer ako ručné sťahovanie na webe.
 */
/**
 * Každá grafika sa kreslí v samostatnej požiadavke — kreslenie viacerých máp
 * v jednom behu prekračovalo výpočtový limit servera a úloha spadla bez záznamu.
 * Ak sa samostatná požiadavka nepodarí, obrázok sa vykreslí priamo tu.
 */
async function renderOne(
  origin: string,
  kind: "radar" | "reports" | "lightning",
): Promise<HourlyPhoto> {
  const site = origin.replace(/\/$/, "");
  try {
    const { loadCronKey } = await import("@/lib/job-runs.server");
    const key = await loadCronKey();
    const res = await fetch(`${site}/api/public/hooks/render-image`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(key ? { "x-cron-secret": key } : {}),
      },
      body: JSON.stringify({ kind }),
    });
    if (!res.ok) throw new Error(`render ${kind}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength < 1000) throw new Error(`render ${kind}: prázdny obrázok`);
    return {
      png: buf,
      filename: res.headers.get("x-filename") ?? `sws-${kind}.png`,
      label: res.headers.get("x-label") ?? kind,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Generovanie obrázka „${kind}“ zlyhalo: ${message}`);
  }
}

export async function renderHourlyPhotos(
  origin: string,
  situation: HourlySituation,
): Promise<HourlyPhoto[]> {
  const photos: HourlyPhoto[] = [];
  photos.push(await renderOne(origin, "radar"));
  photos.push(await renderOne(origin, "reports"));
  if (situation.stormOkresy.length && situation.strikes.length) {
    photos.push(await renderOne(origin, "lightning"));
  }
  return photos;
}

/** Vygeneruje obrázky a text bez odoslania (náhľad). */
export async function renderHourlyPreview(origin: string): Promise<{
  png: Uint8Array;
  photos: HourlyPhoto[];
  caption: string;
  situation: HourlySituation;
}> {
  const situation = await collectSituation(origin);
  const photos = await renderHourlyPhotos(origin, situation);
  return { png: photos[0]!.png, photos, caption: buildCaption(situation), situation };
}

/** Uverejní hodinový príspevok (radar + hlásenia + prípadne blesky) na Facebook. */
export async function publishHourlyToFacebook(options: {
  origin: string;
  force?: boolean;
}): Promise<HourlyPostResult> {
  const { origin, force } = options;
  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) throw new Error("Facebook credentials nie sú nastavené.");

  if (!force) {
    const { isFacebookAutoEnabled, isFacebookIntervalDue } = await import("@/lib/fb-auto.server");
    if (!(await isFacebookAutoEnabled())) {
      return {
        posted: false,
        okresy: 0,
        storms: 0,
        windOkresy: 0,
        reason: "Automatické uverejňovanie je vypnuté v administrácii.",
      };
    }
    const { due, interval } = await isFacebookIntervalDue();
    if (!due) {
      return {
        posted: false,
        okresy: 0,
        storms: 0,
        windOkresy: 0,
        reason: `Interval ${interval} min ešte neuplynul — príspevok sa preskakuje.`,
      };
    }
  }

  const situation = await collectSituation(origin);

  if (situation.reportCount < MIN_REPORTS) {
    return {
      posted: false,
      okresy: situation.reportOkresy.length,
      storms: situation.stormOkresy.length,
      windOkresy: situation.windOkresy.length,
      reason: `Málo hlásení (${situation.reportCount} < ${MIN_REPORTS}) — príspevok sa nezverejňuje.`,
    };
  }

  const photos = await renderHourlyPhotos(origin, situation);
  const caption = buildCaption(situation);
  const site = origin.replace(/\/$/, "");

  const result = await publishMultiPhotoPost({
    pageId,
    pageAccessToken,
    photos: photos.map((p) => ({ png: p.png, filename: p.filename })),
    message: caption,
  });
  if (!result.ok) throw new Error(`Facebook: ${result.error}`);

  await commentOnFacebookPost({
    pageAccessToken,
    postId: result.postId,
    message: `Živý radar, mapy a hlásenia: ${site}/radar\n\n#pocasie #Slovensko #radar #burky #SWS`,
  });

  {
    const { markFacebookPublished } = await import("@/lib/fb-auto.server");
    await markFacebookPublished();
  }

  return {
    posted: true,
    okresy: situation.reportOkresy.length,
    storms: situation.stormOkresy.length,
    windOkresy: situation.windOkresy.length,
    postId: result.postId,
  };
}
