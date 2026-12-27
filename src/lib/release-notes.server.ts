/** Ranná aktualita „Čo je nové na webe“ z RELEASE_NOTES. Nikdy neposiela upozornenie. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { bratislavaDay, bratislavaHour } from "@/lib/forecast-eval";
import { RELEASE_NOTES, releaseImageUrl, type ReleaseNote } from "@/lib/release-notes";

type Admin = SupabaseClient<Database>;
type State = { day: string; ids: string[] };

const KEY = "release-notes:last";
/** Hodina (miestny čas), v ktorej článok vychádza. */
const HOUR = 6;
export const RELEASE_SLUG = "co-je-nove-na-webe";

/** Text článku: jeden odsek na novinku, časti webu pokope. */
export function releaseContent(notes: ReleaseNote[]): string {
  const areas = [...new Set(notes.map((n) => n.area))];
  return areas
    .flatMap((area) => notes.filter((n) => n.area === area).map((n) => `✅ ${area}: ${n.text}`))
    .concat("Niečo nefunguje alebo ti na webe chýba? Napíš nám cez Nahlásiť chybu.")
    .join("\n\n");
}

/** „Hlásenia, Upozornenia a Mapy“ */
export function releasePerex(notes: ReleaseNote[]): string {
  const areas = [...new Set(notes.map((n) => n.area))];
  const list =
    areas.length > 1 ? `${areas.slice(0, -1).join(", ")} a ${areas.at(-1)}` : (areas[0] ?? "");
  return `Novinky na webe swsko.sk: ${list}.`;
}

/**
 * Prvý článok vznikne hneď ako koncept, ďalšie sa zverejnia samy v 6. hodine ráno, najviac
 * jeden denne. Bez nových zápisov sa nedeje nič (vráti null).
 */
export async function announceReleaseNotes(
  admin: Admin,
  now = new Date(),
  all: ReleaseNote[] = RELEASE_NOTES,
): Promise<string | null> {
  const { data, error } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", KEY)
    .maybeSingle();
  // pri chybe databázy radšej nič, inak by vyšli staré novinky znova
  if (error) throw new Error(`novinky: ${error.message}`);
  const last = data?.value as State | null | undefined;
  const day = bratislavaDay(now);
  if (last && (last.day === day || bratislavaHour(now) !== HOUR)) return null;
  const notes = all.filter((n) => !last?.ids.includes(n.id));
  if (!notes.length) return null;

  const { data: category } = await admin
    .from("categories")
    .select("id")
    .eq("slug", "vylepsenia")
    .maybeSingle();
  const [y, m, d] = day.split("-").map(Number);
  const publish = !!last;
  const { error: insertError } = await admin.from("articles").insert({
    title: `Čo je nové na webe (${d}. ${m}. ${y})`,
    slug: `${RELEASE_SLUG}-${day}`,
    perex: releasePerex(notes),
    content: releaseContent(notes),
    image_url: releaseImageUrl(day, notes),
    category_id: category?.id ?? null,
    author_id: null,
    author_name: "SWS",
    status: publish ? "published" : "draft",
    published_at: publish ? now.toISOString() : null,
  });
  // 23505 = článok s dnešnou adresou už existuje, len sa minule nezapísal stav
  if (insertError && insertError.code !== "23505")
    throw new Error(`novinky: ${insertError.message}`);

  const value: State = { day, ids: all.map((n) => n.id) };
  const { error: stateError } = await admin
    .from("site_settings")
    .upsert({ key: KEY, value, updated_at: now.toISOString() });
  if (stateError) throw new Error(`novinky: ${stateError.message}`);
  return publish ? "zverejnené" : "koncept";
}
