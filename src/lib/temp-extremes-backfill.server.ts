import type { SupabaseClient } from "@supabase/supabase-js";
import { updateDailyExtremes } from "@/lib/temp-extremes.server";

/** Archív SHMÚ (1-min dáta) siaha približne 31 dní dozadu. */
const MAX_DAYS_BACK = 31;
/** Deň považujeme za dokončený, keď má spracovaných aspoň toľko súborov. */
const COMPLETE_FILES = 140;

/**
 * Dopočíta denné extrémy pre najnovší nedokončený minulý deň.
 * Jeden beh spracuje jeden deň (po častiach), takže sa nikdy neprekročí
 * limit externých volaní — pravidelné spúšťanie archív postupne doplní.
 */
export async function backfillDailyExtremes(
  supabase: SupabaseClient,
): Promise<{ day: string | null; processed: number; remaining: number }> {
  const { data: rows } = await supabase
    .from("daily_temp_extremes")
    .select("day, processed_files");

  const doneCount = new Map<string, number>();
  for (const r of rows ?? []) {
    doneCount.set(r.day as string, ((r.processed_files as string[] | null) ?? []).length);
  }

  for (let offset = -1; offset >= -MAX_DAYS_BACK; offset--) {
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Bratislava",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(Date.now() + offset * 86_400_000));
    if ((doneCount.get(iso) ?? 0) >= COMPLETE_FILES) continue;
    const result = await updateDailyExtremes(supabase, offset);
    if (result.processed === 0 && result.remaining === 0) continue; // deň už nie je v archíve
    return result;
  }
  return { day: null, processed: 0, remaining: 0 };
}