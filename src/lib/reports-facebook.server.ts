/**
 * Automatické zdieľanie mapy hlásení na Facebook.
 * Ak je v poslednom okne aspoň MIN_OKRESY okresov s hlásením, uverejní sa
 * grafika s popisom (jav, okres, namerané hodnoty).
 */
import {
  commentOnFacebookPost,
  getFacebookCredentials,
  publishPhotoToFacebook,
} from "@/lib/facebook.server";
import {
  renderReportsPng,
  type OkresSummary,
  type ReportPoint,
} from "@/lib/reports-image.server";
import { styleForJav } from "@/lib/jav-style";

/** minimálny počet okresov s hlásením, aby sa príspevok uverejnil */
export const MIN_OKRESY = 5;
/** okno platnosti hlásení pre príspevok (minúty) */
export const WINDOW_MINUTES = 60;
/** koľko nových okresov musí pribudnúť oproti poslednému príspevku */
const MIN_NEW_OKRESY = 2;

export type ReportsPostResult = {
  posted: boolean;
  okresy: number;
  reports: number;
  postId?: string;
  reason?: string;
  okresList?: string[];
};

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** Priradí okresom najbližšie merania (teplota, náraz vetra) zo SHMÚ. */
async function attachMeasurements(
  okresy: Omit<OkresSummary, "temp" | "gust">[],
  origin: string,
): Promise<OkresSummary[]> {
  try {
    const [{ fetchShmuReadings }, { loadDistricts, resolveOkres }] = await Promise.all([
      import("@/lib/shmu-current.server"),
      import("@/lib/lightning.server"),
    ]);
    const [readings, districts] = await Promise.all([
      fetchShmuReadings(),
      loadDistricts(origin),
    ]);
    const byOkres = new Map<string, { temp: number | null; gust: number | null }>();
    for (const r of readings) {
      if (r.lat == null || r.lon == null) continue;
      const okres = resolveOkres(districts, r.lat, r.lon);
      if (!okres) continue;
      const prev = byOkres.get(okres);
      byOkres.set(okres, {
        temp: prev?.temp ?? r.temp ?? null,
        gust: Math.max(prev?.gust ?? 0, r.gust ?? 0) || null,
      });
    }
    return okresy.map((o) => ({
      ...o,
      temp: byOkres.get(o.okres)?.temp ?? null,
      gust: byOkres.get(o.okres)?.gust ?? null,
    }));
  } catch {
    return okresy.map((o) => ({ ...o, temp: null, gust: null }));
  }
}

/** Načíta hlásenia z okna, zoskupí ich podľa okresu a doplní merania. */
async function collectOkresy(origin: string): Promise<{
  okresy: OkresSummary[];
  points: ReportPoint[];
  totalReports: number;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const { data: reports, error } = await supabaseAdmin
    .from("reports")
    .select("typ_javu, okres, lokalita, created_at, lat, lon")
    .gte("created_at", since)
    .not("okres", "is", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);

  // dominantný jav na okres
  const groups = new Map<
    string,
    { counts: Map<string, number>; newest: string; miesta: Set<string> }
  >();
  for (const r of reports ?? []) {
    const okres = r.okres as string;
    const g =
      groups.get(okres) ??
      { counts: new Map<string, number>(), newest: r.created_at, miesta: new Set<string>() };
    g.counts.set(r.typ_javu, (g.counts.get(r.typ_javu) ?? 0) + 1);
    const lok = (r.lokalita as string | null)?.trim();
    if (lok && lok.toLowerCase() !== okres.toLowerCase()) g.miesta.add(lok);
    if (r.created_at > g.newest) g.newest = r.created_at;
    groups.set(okres, g);
  }

  const base = [...groups.entries()]
    .map(([okres, g]) => {
      const [jav, count] = [...g.counts.entries()].sort((a, b) => b[1] - a[1])[0]!;
      return { okres, jav, count, newest: g.newest, miesta: [...g.miesta].slice(0, 4) };
    })
    .sort((a, b) => (a.newest < b.newest ? 1 : -1));

  const okresy = base.length ? await attachMeasurements(base, origin) : [];
  const points: ReportPoint[] = (reports ?? [])
    .filter((r) => r.lat != null && r.lon != null)
    .map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), jav: r.typ_javu }));
  return { okresy, points, totalReports: (reports ?? []).length };
}

/** Zostaví údaje pre grafiku + PNG bez odoslania na Facebook (náhľad v admine). */
export async function renderReportsPreview(origin: string): Promise<{
  png: Uint8Array;
  okresy: number;
  reports: number;
}> {
  const { okresy, points, totalReports } = await collectOkresy(origin);
  if (!okresy.length) throw new Error("Momentálne nie sú žiadne hlásenia.");
  const png = await renderReportsPng(
    {
      okresy,
      points,
      reports: totalReports,
      windowMinutes: WINDOW_MINUTES,
      generatedAt: new Date().toISOString(),
    },
    origin,
  );
  return { png, okresy: okresy.length, reports: totalReports };
}

export async function publishReportsToFacebook(options: {
  origin: string;
  force?: boolean;
}): Promise<ReportsPostResult> {
  const { origin, force = false } = options;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { okresy, points, totalReports } = await collectOkresy(origin);

  if (!okresy.length) {
    return { posted: false, okresy: 0, reports: 0, reason: "no-reports" };
  }
  if (!force && okresy.length < MIN_OKRESY) {
    return {
      posted: false,
      okresy: okresy.length,
      reports: totalReports,
      reason: "below-threshold",
    };
  }

  // duplicita — porovnáme zloženie okresov s posledným úspešným príspevkom
  if (!force) {
    const { data: previous } = await supabaseAdmin
      .from("job_runs")
      .select("detail, created_at")
      .eq("job", "reports-facebook")
      .eq("ok", true)
      .order("created_at", { ascending: false })
      .limit(10);
    const last = (previous ?? []).find((r) => (r.detail as { posted?: boolean } | null)?.posted);
    const lastList = ((last?.detail as { okresList?: string[] } | null)?.okresList ?? []) as string[];
    if (lastList.length) {
      const prev = new Set(lastList);
      const fresh = okresy.filter((o) => !prev.has(o.okres)).length;
      if (fresh < MIN_NEW_OKRESY) {
        return {
          posted: false,
          okresy: okresy.length,
          reports: totalReports,
          reason: "no-significant-change",
        };
      }
    }
  }

  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) throw new Error("Facebook credentials nie sú nastavené.");

  const generatedAt = new Date().toISOString();
  const png = await renderReportsPng(
    { okresy, points, reports: totalReports, windowMinutes: WINDOW_MINUTES, generatedAt },
    origin,
  );

  const javCounts = new Map<string, number>();
  for (const o of okresy) javCounts.set(o.jav, (javCounts.get(o.jav) ?? 0) + 1);
  const summary = [...javCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([jav, n]) => `${styleForJav(jav).emoji} ${jav} v ${n} okresoch`)
    .join(", ");

  // pri veľa okresoch zoskupíme podľa javu, inak detailný riadok na okres
  let lines: string[];
  if (okresy.length > 12) {
    const byJav = new Map<string, string[]>();
    for (const o of okresy) {
      const arr = byJav.get(o.jav) ?? [];
      arr.push(o.okres);
      byJav.set(o.jav, arr);
    }
    lines = [...byJav.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([jav, list]) => {
        const head = list.slice(0, 10).join(", ");
        const rest = list.length - 10;
        return `${styleForJav(jav).emoji} ${jav}: ${head}${rest > 0 ? ` a ďalších ${rest}` : ""}`;
      });
  } else {
    lines = okresy.map((o) => {
      const vals = [
        o.temp != null ? `${o.temp.toFixed(1)} °C` : null,
        o.gust != null ? `nárazy ${Math.round(o.gust * 3.6)} km/h` : null,
      ]
        .filter(Boolean)
        .join(", ");
      const miesta = o.miesta?.length ? ` — ${o.miesta.join(", ")}` : "";
      return `${styleForJav(o.jav).emoji} okres ${o.okres}${miesta} — ${o.jav} (${fmtTime(o.newest)})${vals ? ` · ${vals}` : ""}`;
    });
  }

  const site = origin.replace(/\/$/, "");
  const caption =
    `📍 Aktuálne hlásenia — ${fmtTime(generatedAt)}\n\n` +
    `${summary}.\n\n${lines.join("\n")}\n\n` +
    `Hlásenia sú z posledných ${WINDOW_MINUTES} minút. Vidíte niečo aj u vás? Pošlite nám hlásenie. 👇`;

  const result = await publishPhotoToFacebook({
    pageId,
    pageAccessToken,
    png,
    caption,
    filename: `sws-hlasenia-${generatedAt.slice(0, 16).replace(/[:T]/g, "-")}.png`,
  });
  if (!result.ok) throw new Error(`Facebook: ${result.error}`);

  await commentOnFacebookPost({
    pageAccessToken,
    postId: result.postId,
    message: `Živá mapa hlásení: ${site}/hlasenia\n\n#pocasie #Slovensko #hlasenia #burka`,
  });

  return {
    posted: true,
    okresy: okresy.length,
    reports: totalReports,
    postId: result.postId,
    okresList: okresy.map((o) => o.okres),
  };
}
