import { computeTempWindowExtremes, localDayIso } from "@/lib/temp-window.server";
import { renderTempWindowPng } from "@/lib/temp-window-image.server";
import { getFacebookCredentials, publishPhotoToFacebook } from "@/lib/facebook.server";

const MONTHS = [
  "januára","februára","marca","apríla","mája","júna",
  "júla","augusta","septembra","októbra","novembra","decembra",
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
export async function publishDailyMaxToFacebook(options: {
  origin: string;
  force?: boolean;
}): Promise<DailyMaxPostResult> {
  const { origin, force = false } = options;
  const day = localDayIso();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  if (!force) {
    const { data: previous } = await supabaseAdmin
      .from("job_runs")
      .select("id, detail")
      .eq("job", "daily-max-facebook")
      .eq("ok", true)
      .order("created_at", { ascending: false })
      .limit(5);
    const already = (previous ?? []).some(
      (r) => (r.detail as { day?: string; posted?: boolean } | null)?.day === day
        && (r.detail as { posted?: boolean } | null)?.posted,
    );
    if (already) return { posted: false, day, stations: 0, reason: "already-posted" };
  }

  const data = await computeTempWindowExtremes("day");
  if (!data.stations.length) {
    return { posted: false, day, stations: 0, reason: "no-data" };
  }

  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) {
    throw new Error("Facebook credentials nie sú nastavené.");
  }

  const png = await renderTempWindowPng(data, origin);
  const warmest = data.stations[0]!;
  const coldest = data.stations[data.stations.length - 1]!;
  const caption =
    `🌡️ Denné maximá — ${longDate(day)}\n\n` +
    `Najvyššiu teplotu ${warmest.temp.toFixed(1)} °C namerali v stanici ${warmest.name}. ` +
    `Najnižšie denné maximum ${coldest.temp.toFixed(1)} °C hlásila stanica ${coldest.name}. ` +
    `Do prehľadu sme zahrnuli ${data.stations.length} staníc s meraniami počas celého dňa.\n\n` +
    `Kompletné teploty a mapy nájdete na ${origin.replace(/\/$/, "")}/pocasie\n\n` +
    `#pocasie #Slovensko #teploty #SHMU`;

  const result = await publishPhotoToFacebook({
    pageId,
    pageAccessToken,
    png,
    caption,
    filename: `sws-denne-maxima-${day}.png`,
  });
  if (!result.ok) throw new Error(result.error);

  return { posted: true, day, stations: data.stations.length, postId: result.postId };
}
