import { computeTempWindowExtremes, localDayIso } from "@/lib/temp-window.server";
import { renderTempWindowPng } from "@/lib/temp-window-image.server";
import {
  commentOnFacebookPost,
  getFacebookCredentials,
  publishPhotoToFacebook,
} from "@/lib/facebook.server";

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

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${MONTHS[m - 1]} ${y}`;
}

export type DailyMaxPostResult = {
  posted: boolean;
  day: string;
  stations: number;
  postId?: string;
  reason?: string;
};

/**
 * Vygeneruje grafiku denných maxím a uverejní ju ako príspevok s fotkou na FB.
 * `force` preskočí kontrolu duplicity (ručné spustenie z adminu).
 */
export async function publishTempWindowToFacebook(options: {
  origin: string;
  force?: boolean;
  mode?: "day" | "night";
}): Promise<DailyMaxPostResult> {
  const { origin, force = false, mode = "day" } = options;
  const night = mode === "night";
  const job = night ? "night-min-facebook" : "daily-max-facebook";
  const day = localDayIso();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  if (!force) {
    const { isFacebookAutoEnabled } = await import("@/lib/fb-auto.server");
    if (!(await isFacebookAutoEnabled())) {
      return { posted: false, day, stations: 0, reason: "auto-disabled" };
    }
    const { data: previous } = await supabaseAdmin
      .from("job_runs")
      .select("id, detail")
      .eq("job", job)
      .eq("ok", true)
      .order("created_at", { ascending: false })
      .limit(5);
    const already = (previous ?? []).some(
      (r) =>
        (r.detail as { day?: string; posted?: boolean } | null)?.day === day &&
        (r.detail as { posted?: boolean } | null)?.posted,
    );
    if (already) return { posted: false, day, stations: 0, reason: "already-posted" };
  }

  const data = await computeTempWindowExtremes(mode);
  if (!data.stations.length) {
    return { posted: false, day, stations: 0, reason: "no-data" };
  }

  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) {
    throw new Error("Facebook credentials nie sú nastavené.");
  }

  let png: Uint8Array;
  try {
    png = await renderTempWindowPng(data, origin);
  } catch (err) {
    throw new Error(
      `Nepodarilo sa vygenerovať obrázok: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  const warmest = data.stations[0]!;
  const coldest = data.stations[data.stations.length - 1]!;
  const site = origin.replace(/\/$/, "");
  const caption = night
    ? `🌙 Nočné minimá — ${longDate(day)}\n\n` +
      `Najnižšiu teplotu ${coldest.temp.toFixed(1)} °C namerali v stanici ${coldest.name}. ` +
      `Najvyššie nočné minimum ${warmest.temp.toFixed(1)} °C hlásila stanica ${warmest.name}. ` +
      `Do prehľadu sme zahrnuli ${data.stations.length} staníc s meraniami počas celej noci.\n\n` +
      `Aké minimum ste namerali u vás? Napíšte do komentárov. 👇`
    : `🌡️ Denné maximá — ${longDate(day)}\n\n` +
      `Najvyššiu teplotu ${warmest.temp.toFixed(1)} °C namerali v stanici ${warmest.name}. ` +
      `Najnižšie denné maximum ${coldest.temp.toFixed(1)} °C hlásila stanica ${coldest.name}. ` +
      `Do prehľadu sme zahrnuli ${data.stations.length} staníc s meraniami počas celého dňa.\n\n` +
      `Koľko ukázal teplomer u vás? Napíšte do komentárov. 👇`;

  const result = await publishPhotoToFacebook({
    pageId,
    pageAccessToken,
    png,
    caption,
    filename: `sws-${night ? "nocne-minima" : "denne-maxima"}-${day}.png`,
  });
  if (!result.ok) throw new Error(`Facebook: ${result.error}`);

  // Odkaz a hashtagy dávame do prvého komentára — v hlavnom texte znižujú dosah.
  await commentOnFacebookPost({
    pageAccessToken,
    postId: result.postId,
    message: `Teplota vzduchu, mapy a história staníc: ${site}/pocasie\n\n#pocasie #Slovensko #teploty #SHMU`,
  });

  return { posted: true, day, stations: data.stations.length, postId: result.postId };
}

export function publishDailyMaxToFacebook(options: {
  origin: string;
  force?: boolean;
}): Promise<DailyMaxPostResult> {
  return publishTempWindowToFacebook({ ...options, mode: "day" });
}

export function publishNightMinToFacebook(options: {
  origin: string;
  force?: boolean;
}): Promise<DailyMaxPostResult> {
  return publishTempWindowToFacebook({ ...options, mode: "night" });
}
