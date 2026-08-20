/**
 * Hodinový príspevok na Facebook: vždy radar a mapa hlásení, pri búrke aj
 * mapa bleskov — všetko v jednom príspevku s krátkym textom.
 */
import {
  commentOnFacebookPost,
  getFacebookCredentials,
  publishMultiPhotoPost,
} from "@/lib/facebook.server";
import { renderRadarMapPng } from "@/lib/radar-image.server";
import { renderSocialFramePng } from "@/lib/social-frame.server";
import { LIGHTNING_WINDOW_MS } from "@/lib/lightning-constants";
import { WIND_LEVELS, toKmh } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";

/** hlásenia sa počítajú za poslednú hodinu */
const REPORTS_WINDOW_MIN = 60;
/** od koľkých zasiahnutých okresov spomenieme hlásenia v texte */
export const MIN_OKRESY = 5;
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

function fmtDateTime(d: Date): string {
  const date = d.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });
  const time = d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  return `${date}, ${time}`;
}

function listOkresy(list: string[], max = 4): string {
  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  const joined =
    shown.length > 1 ? `${shown.slice(0, -1).join(", ")} a ${shown[shown.length - 1]}` : shown[0]!;
  return rest > 0 ? `${joined} a ďalších ${rest}` : joined;
}

export type HourlySituation = {
  /** okresy s hlásením za poslednú hodinu */
  reportOkresy: string[];
  /** dominantné javy podľa počtu okresov */
  javy: { jav: string; okresy: string[] }[];
  /** farba okresu podľa dominantného javu (pre mapu hlásení) */
  okresFill: Record<string, string>;
  /** okresy s búrkou (aspoň 3 výboje za 15 minút) */
  stormOkresy: string[];
  /** súradnice výbojov pre mapu bleskov */
  strikes: { lat: number; lon: number }[];
  /** okresy so silným vetrom aspoň druhého (oranžového) stupňa */
  windOkresy: { okres: string; kmh: number }[];
};

/** Zozbiera aktuálnu situáciu — hlásenia, búrky, vietor. */
export async function collectSituation(origin: string): Promise<HourlySituation> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - REPORTS_WINDOW_MIN * 60_000).toISOString();
  const strikesSince = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();

  const [reportsRes, strikesRes, gusts] = await Promise.all([
    supabaseAdmin
      .from("reports")
      .select("typ_javu, okres, created_at")
      .gte("created_at", since)
      .not("okres", "is", null)
      .limit(500),
    supabaseAdmin
      .from("lightning_strikes")
      .select("okres, lat, lon")
      .gte("struck_at", strikesSince)
      .limit(5000),
    import("@/lib/shmu-wind.server")
      .then((m) => m.fetchLatestGusts())
      .catch(() => []),
  ]);

  const javMap = new Map<string, Set<string>>();
  const reportOkresy = new Set<string>();
  const okresJav = new Map<string, string>();
  for (const r of reportsRes.data ?? []) {
    const okres = r.okres as string;
    reportOkresy.add(okres);
    if (!okresJav.has(okres)) okresJav.set(okres, r.typ_javu);
    const set = javMap.get(r.typ_javu) ?? new Set<string>();
    set.add(okres);
    javMap.set(r.typ_javu, set);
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
    try {
      const { loadDistricts, resolveOkres } = await import("@/lib/lightning.server");
      const districts = await loadDistricts(origin);
      const best = new Map<string, number>();
      for (const g of strong) {
        const okres = resolveOkres(districts, g.lat, g.lon) ?? g.name;
        best.set(okres, Math.max(best.get(okres) ?? 0, g.gust));
      }
      windOkresy = [...best.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([okres, ms]) => ({ okres, kmh: toKmh(ms) }));
    } catch {
      windOkresy = [];
    }
  }

  return {
    reportOkresy: [...reportOkresy],
    javy: [...javMap.entries()]
      .map(([jav, set]) => ({ jav, okresy: [...set] }))
      .sort((a, b) => b.okresy.length - a.okresy.length),
    okresFill,
    stormOkresy,
    strikes,
    windOkresy,
  };

}

/** Zostaví text príspevku — nadpis, čas a najviac dve vety o nebezpečenstvách. */
export function buildCaption(s: HourlySituation, now = new Date()): string {
  const sentences: string[] = [];

  if (s.stormOkresy.length) {
    sentences.push(
      s.stormOkresy.length === 1
        ? `Búrka zasahuje okres ${s.stormOkresy[0]}.`
        : `Búrky zasahujú okresy ${listOkresy(s.stormOkresy)}.`,
    );
  }

  if (s.windOkresy.length) {
    const top = s.windOkresy[0]!;
    sentences.push(
      `Silný vietor s nárazmi do ${top.kmh} km/h evidujeme v okrese ${top.okres}` +
        (s.windOkresy.length > 1 ? ` a v ďalších ${s.windOkresy.length - 1} okresoch.` : "."),
    );
  }

  if (sentences.length < 2 && s.reportOkresy.length >= MIN_OKRESY) {
    const jav = s.javy[0];
    const detail =
      jav && jav.okresy.length <= 4
        ? `, ide najmä o jav „${jav.jav}“ (${listOkresy(jav.okresy)})`
        : jav
          ? `, najčastejšie hláseným javom je „${jav.jav}“ (${jav.okresy.length} okresov)`
          : "";
    sentences.push(
      `Za poslednú hodinu máme hlásenia zo ${s.reportOkresy.length} okresov${detail}.`,
    );
  }

  if (!sentences.length) {
    sentences.push("Momentálne neevidujeme výraznejšie nebezpečné javy, situácia je pokojná.");
  }

  return (
    `Aktuálna situácia na našom území\n${fmtDateTime(now)}\n\n` + sentences.slice(0, 2).join(" ")
  );
}

export type HourlyPhoto = { png: Uint8Array; filename: string; label: string };

/** Vysvetlivky radarovej stupnice — rovnaké ako na webe. */
const RADAR_LEGEND = [
  { color: "#3884ff", label: "slabý dážď" },
  { color: "#22c55e", label: "dážď" },
  { color: "#facc15", label: "silný dážď" },
  { color: "#f97316", label: "prehánky / búrka" },
  { color: "#f43f5e", label: "intenzívne jadro" },
  { color: "#d946ef", label: "extrém / krupobitie" },
];

function fmtClock(d = new Date()): string {
  return d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** Vygeneruje sadu obrázkov — vždy radar a hlásenia, pri búrke aj blesky. */
export async function renderHourlyPhotos(
  origin: string,
  situation: HourlySituation,
): Promise<HourlyPhoto[]> {
  const stamp = Date.now();
  const now = new Date();
  const clock = fmtClock(now);
  const date = now.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });

  const tasks: Promise<HourlyPhoto>[] = [
    renderRadarMapPng(origin, { radar: true })
      .then((r) =>
        renderSocialFramePng(origin, {
          title: "Radar zrážok",
          subtitle: `${date} · ${
            r.radarTime ? `snímka o ${fmtClock(new Date(r.radarTime))}` : `stav o ${clock}`
          }`,
          mapPng: r.png,
          legend: RADAR_LEGEND,
          source: "Dáta: SHMÚ – rádiolokačná odrazivosť",
          accent: "#38bdf8",
        }),
      )
      .then((png) => ({ png, filename: `sws-radar-${stamp}.png`, label: "radar" })),
    renderRadarMapPng(origin, { radar: false, okresFill: situation.okresFill })
      .then((r) =>
        renderSocialFramePng(origin, {
          title: "Aktuálne hlásenia",
          subtitle: `${date} · ${clock} · ${situation.reportOkresy.length} ${
            situation.reportOkresy.length === 1 ? "okres" : "okresov"
          } za poslednú hodinu`,
          mapPng: r.png,
          legend: situation.javy
            .slice(0, 8)
            .map((j) => ({ color: styleForJav(j.jav).color, label: `${j.jav} (${j.okresy.length})` })),
          source: "Dáta: hlásenia používateľov SWS",
          accent: "#fb923c",
        }),
      )
      .then((png) => ({ png, filename: `sws-hlasenia-${stamp}.png`, label: "hlásenia" })),
  ];

  if (situation.stormOkresy.length && situation.strikes.length) {
    tasks.push(
      renderRadarMapPng(origin, {
        radar: true,
        dots: situation.strikes.map((s) => ({ lat: s.lat, lon: s.lon, color: "#fde047", r: 3 })),
      })
        .then((r) =>
          renderSocialFramePng(origin, {
            title: "Blesky a búrky",
            subtitle: `${date} · ${clock} · ${situation.strikes.length} výbojov, ${
              situation.stormOkresy.length
            } ${situation.stormOkresy.length === 1 ? "okres s búrkou" : "okresov s búrkou"}`,
            mapPng: r.png,
            legend: [
              { color: "#fde047", label: "výboj za posledných 15 min" },
              ...RADAR_LEGEND.slice(2, 5),
            ],
            source: "Dáta: Blitzortung.org, radar SHMÚ",
            accent: "#fde047",
          }),
        )
        .then((png) => ({ png, filename: `sws-blesky-${stamp}.png`, label: "blesky" })),
    );
  }

  return Promise.all(tasks);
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
  const { origin } = options;
  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) throw new Error("Facebook credentials nie sú nastavené.");

  const { photos, caption, situation } = await renderHourlyPreview(origin);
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

  return {
    posted: true,
    okresy: situation.reportOkresy.length,
    storms: situation.stormOkresy.length,
    windOkresy: situation.windOkresy.length,
    postId: result.postId,
  };
}

