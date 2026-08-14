import type { SupabaseClient } from "@supabase/supabase-js";
import { toKmh } from "./wind-constants";
import { getFacebookCredentials, publishArticleToFacebook } from "./facebook.server";


/** Kategória „pocasie“ – sem sa ukladajú automatické denné súhrny. */
const CATEGORY_SLUG = "pocasie";

const MONTHS = [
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

function skDayIso(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${MONTHS[m - 1]} ${y}`;
}

function timeOf(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("sk-SK", {
    timeZone: "Europe/Bratislava",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function hlaseniaWord(n: number): string {
  if (n === 1) return "hlásenie";
  if (n >= 2 && n <= 4) return "hlásenia";
  return "hlásení";
}

export type DailySummaryResult =
  | { created: false; reason: string; day: string }
  | {
      created: true;
      day: string;
      slug: string;
      id: string;
      fbPostId?: string;
      fbError?: string;
    };

export type DailySummaryOptions = {
  /** Publish the generated article to the configured Facebook page. */
  publishToFacebook?: boolean;
  /** Site origin used for shared links. Defaults to https://swsko.sk. */
  origin?: string;
};


/**
 * Vygeneruje textový súhrn dňa (teplotné extrémy, hlásenia, vietor, zrážky)
 * a uloží ho ako článok v Aktualitách v kategórii „pocasie“.
 * Ak už súhrn pre daný deň existuje, nič sa neprepisuje.
 */
export async function generateDailySummary(
  supabase: SupabaseClient,
  dayOffset = 0,
  options: DailySummaryOptions = {},
): Promise<DailySummaryResult> {
  const { publishToFacebook = false, origin = "https://swsko.sk" } = options;
  const day = skDayIso(dayOffset);
  const slug = `suhrn-pocasia-${day}`;

  const { data: existing } = await supabase
    .from("articles")
    .select("id, fb_post_id")
    .eq("slug", slug)
    .maybeSingle();
  if (existing) return { created: false, reason: "already-exists", day };

  // hranice dňa v slovenskom čase (SR je UTC+1/+2 – použijeme offset z Date)
  const dayStart = new Date(`${day}T00:00:00+02:00`);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);


  const [extremesRes, liveReportsRes, archivedReportsRes, historyRes] = await Promise.all([
    supabase.from("daily_temp_extremes").select("*").eq("day", day).maybeSingle(),
    supabase
      .from("reports")
      .select("typ_javu, okres, created_at")
      .gte("created_at", dayStart.toISOString())
      .lt("created_at", dayEnd.toISOString()),
    supabase
      .from("reports_archive")
      .select("typ_javu, okres, created_at")
      .gte("created_at", dayStart.toISOString())
      .lt("created_at", dayEnd.toISOString()),
    supabase
      .from("station_history")
      .select("station_name, gust, rain, measured_at")
      .gte("measured_at", dayStart.toISOString())
      .lt("measured_at", dayEnd.toISOString())
      .limit(20000),
  ]);

  const ex = extremesRes.data as
    | {
        max_temp: number | null;
        max_name: string | null;
        max_time: string | null;
        min_temp: number | null;
        min_name: string | null;
        min_time: string | null;
      }
    | null;

  type ReportRow = { typ_javu: string; okres: string | null };
  const reports = [
    ...((liveReportsRes.data ?? []) as ReportRow[]),
    ...((archivedReportsRes.data ?? []) as ReportRow[]),
  ];

  const byJav = new Map<string, number>();
  const byOkres = new Map<string, number>();
  const okresJav = new Map<string, Map<string, number>>();
  for (const r of reports) {
    byJav.set(r.typ_javu, (byJav.get(r.typ_javu) ?? 0) + 1);
    if (r.okres) {
      byOkres.set(r.okres, (byOkres.get(r.okres) ?? 0) + 1);
      const inner = okresJav.get(r.okres) ?? new Map<string, number>();
      inner.set(r.typ_javu, (inner.get(r.typ_javu) ?? 0) + 1);
      okresJav.set(r.okres, inner);
    }
  }

  type HistRow = { station_name: string | null; gust: number | null; rain: number | null };
  let topGust: { name: string; value: number } | null = null;
  let topRain: { name: string; value: number } | null = null;
  for (const row of (historyRes.data ?? []) as HistRow[]) {
    const name = row.station_name ?? "";
    if (row.gust != null && Number(row.gust) > (topGust?.value ?? -1)) {
      topGust = { name, value: Number(row.gust) };
    }
    if (row.rain != null && Number(row.rain) > (topRain?.value ?? -1)) {
      topRain = { name, value: Number(row.rain) };
    }
  }

  const hasData = Boolean(ex?.max_temp != null || reports.length || topGust);
  if (!hasData) return { created: false, reason: "no-data", day };

  const paragraphs: string[] = [];
  const dateLabel = longDate(day);

  if (ex?.max_temp != null || ex?.min_temp != null) {
    const parts: string[] = [];
    if (ex?.max_temp != null) {
      parts.push(
        `Najvyššiu teplotu ${Number(ex.max_temp).toFixed(1)} °C namerali v stanici ${ex.max_name}${
          ex.max_time ? ` o ${timeOf(ex.max_time)}` : ""
        }.`,
      );
    }
    if (ex?.min_temp != null) {
      parts.push(
        `Najnižšia teplota ${Number(ex.min_temp).toFixed(1)} °C bola zaznamenaná v stanici ${ex.min_name}${
          ex.min_time ? ` o ${timeOf(ex.min_time)}` : ""
        }.`,
      );
    }
    paragraphs.push(parts.join(" "));
  }

  if (reports.length) {
    const javList = [...byJav.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([typ, count]) => `${typ} (${count})`)
      .join(", ");
    const topOkresy = [...byOkres.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([okres, count]) => `${okres} (${count})`)
      .join(", ");
    paragraphs.push(
      `Komunita počas dňa poslala ${reports.length} ${hlaseniaWord(reports.length)}: ${javList}.${
        topOkresy ? ` Najviac hlásení pribudlo v okresoch ${topOkresy}.` : ""
      }`,
    );

    if (okresJav.size) {
      const detail = [...okresJav.entries()]
        .sort((a, b) => (byOkres.get(b[0]) ?? 0) - (byOkres.get(a[0]) ?? 0) || a[0].localeCompare(b[0], "sk"))
        .map(([okres, javy]) => {
          const list = [...javy.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([typ, count]) => (count > 1 ? `${typ} ×${count}` : typ))
            .join(", ");
          return `• ${okres}: ${list}`;
        })
        .join("\n");
      paragraphs.push(`Hlásenia podľa okresov:\n${detail}`);
    }
  } else {
    paragraphs.push("Počas dňa nepribudli žiadne hlásenia od komunity.");
  }

  const windRain: string[] = [];
  if (topGust && topGust.value > 0) {
    windRain.push(
      `Najsilnejší nameraný náraz vetra dosiahol ${toKmh(topGust.value)} km/h (${topGust.name}).`,
    );
  }
  // Hodnoty pod 1 mm sú zvyčajne šum senzora (rosa, kondenzácia) — nepovažujeme ich za dážď.
  if (topRain && topRain.value >= 1) {
    windRain.push(`Najvyšší úhrn zrážok ${topRain.value.toFixed(1)} mm hlásila stanica ${topRain.name}.`);
  }
  if (windRain.length) paragraphs.push(windRain.join(" "));

  paragraphs.push(
    "Súhrn je generovaný automaticky z meraní SHMÚ, komunitných hlásení a detekcie bleskov. Podrobnosti nájdete v sekciách Mapy a Počasie.",
  );

  const title = `Počasie ${dateLabel} — súhrn dňa`;
  const content = paragraphs.join("\n\n");
  const perex =
    ex?.max_temp != null
      ? `Maximum ${Number(ex.max_temp).toFixed(1)} °C (${ex.max_name}), minimum ${
          ex.min_temp != null ? `${Number(ex.min_temp).toFixed(1)} °C (${ex.min_name})` : "—"
        }, ${reports.length} ${hlaseniaWord(reports.length)}.`
      : `${reports.length} ${hlaseniaWord(reports.length)} počas dňa.`;

  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("type", "article")
    .eq("slug", CATEGORY_SLUG)
    .maybeSingle();

  // náhľadový obrázok podľa prevládajúceho charakteru dňa
  const javKeys = [...byJav.keys()].join(" ").toLowerCase();
  let image = "/suhrn/pokojny-den.jpg";
  if (javKeys.includes("búr") || javKeys.includes("blesk") || javKeys.includes("krúp")) {
    image = "/suhrn/burka.jpg";
  } else if (javKeys.includes("vietor") || (topGust?.value ?? 0) >= 15) {
    image = "/suhrn/vietor.jpg";
  } else if (javKeys.includes("dáž") || javKeys.includes("zráž") || (topRain?.value ?? 0) >= 5) {
    image = "/suhrn/dazd.jpg";
  } else if ((ex?.max_temp ?? 0) >= 30) {
    image = "/suhrn/horuci-den.jpg";
  }

  const { data: inserted, error } = await supabase
    .from("articles")
    .insert({
      title,
      slug,
      perex,
      content,
      category_id: category?.id ?? null,
      image_url: image,
      status: "published",
      published_at: new Date().toISOString(),
      author_name: "SWS",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const articleId = (inserted as { id: string }).id;
  let fbPostId: string | undefined;
  let fbError: string | undefined;

  if (publishToFacebook) {
    const { pageId, pageAccessToken } = getFacebookCredentials();
    if (pageId && pageAccessToken) {
      const link = `${origin.replace(/\/$/, "")}/aktuality/${slug}`;
      const result = await publishArticleToFacebook({
        pageId,
        pageAccessToken,
        title,
        message: perex,
        link,
      });
      if (result.ok) {
        fbPostId = result.postId;
        await supabase.from("articles").update({ fb_post_id: result.postId }).eq("id", articleId);
      } else {
        fbError = result.error;
      }
    } else {
      fbError = "Facebook credentials nie sú nastavené.";
    }

    await supabase.from("job_runs").insert({
      job: "daily-summary-facebook",
      ok: Boolean(fbPostId),
      error: fbError ?? null,
      detail: { articleId, slug, day, fbPostId: fbPostId ?? null },
    });
  }

  return { created: true, day, slug, id: articleId, fbPostId, fbError };
}

