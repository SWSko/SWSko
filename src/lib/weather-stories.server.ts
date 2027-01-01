import type { SupabaseClient } from "@supabase/supabase-js";
import { STORY_SLOT, type StorySlot, type StoryStrike } from "@/lib/weather-story";
import { storySlots } from "@/lib/story-slots";

const HOUR = 3_600_000;
/** Databáza vráti najviac 1000 riadkov na jednu požiadavku. */
const PAGE = 1000;

/** Merania jednej hodiny v desaťminútovkách. */
export async function loadStorySlots(
  start: number,
): Promise<{ slots: StorySlot[]; complete: boolean; reason?: string }> {
  const { edgeCached } = await import("@/lib/server-cache");
  const load = async () => {
    const { fetchArchiveMinutes } = await import("@/lib/shmu-rain-archive.server");
    const { minutes, gap, reason } = await fetchArchiveMinutes(start, 300);
    return { slots: storySlots(minutes, start, start + HOUR), complete: !gap, reason };
  };
  // staršia hodina sa už nemení; výpadok súboru sa do medzipamäte neuloží
  if (Date.now() - start < 3 * HOUR) return load();
  try {
    const slots = await edgeCached(`story-hour:1:${start}`, 24 * HOUR, async () => {
      const hour = await load();
      if (!hour.complete) throw new IncompleteHour(hour.slots, hour.reason);
      return hour.slots;
    });
    return { slots, complete: true };
  } catch (e) {
    if (e instanceof IncompleteHour) return { slots: e.slots, complete: false, reason: e.reason };
    throw e;
  }
}
class IncompleteHour extends Error {
  constructor(
    readonly slots: StorySlot[],
    readonly reason: string,
  ) {
    super("Hodina nie je úplná.");
  }
}

/** Blesky na Slovensku (od, do]. */
export async function loadStoryStrikes(
  supabase: SupabaseClient,
  from: number,
  to: number,
): Promise<StoryStrike[]> {
  const out: StoryStrike[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("lightning_strikes")
      .select("struck_at, lat, lon, okres")
      .gt("struck_at", new Date(from).toISOString())
      .lte("struck_at", new Date(to).toISOString())
      .not("okres", "is", null)
      .order("struck_at")
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    if (error) throw new Error("Blesky sa nepodarilo načítať. Skús to znova.");
    for (const r of data ?? [])
      out.push({
        at: Date.parse(r.struck_at),
        lat: Number(r.lat),
        lon: Number(r.lon),
        okres: String(r.okres),
      });
    if ((data?.length ?? 0) < PAGE) return out;
  }
}

/** Radarové snímky v desaťminútových časoch. */
export async function storyRadarFiles(from: number, to: number) {
  const { listShmuFramesBetween } = await import("@/lib/shmu-radar.server");
  return (await listShmuFramesBetween(from, to)).filter(
    (f) => Date.parse(f.time) % STORY_SLOT === 0,
  );
}
