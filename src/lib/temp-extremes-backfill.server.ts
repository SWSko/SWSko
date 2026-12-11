import type { SupabaseClient } from "@supabase/supabase-js";
import { updateDailyExtremes } from "@/lib/temp-extremes.server";

/** Archív SHMÚ (1-min dáta) siaha približne 31 dní dozadu. */
const MAX_DAYS_BACK = 31;
/**
 * Deň považujeme za dokončený, keď má spracovaných aspoň toľko súborov.
 * Do 10. 12. 2026 sa čítal každý druhý súbor (~144 denne); tieto uzavreté dni
 * sa neprepočítavajú. Odvtedy sa číta každý súbor (~288 denne).
 */
const ALL_FILES_SINCE = "2026-12-11";
function completeFiles(iso: string): number {
  return iso < ALL_FILES_SINCE ? 140 : 270;
}
/** Maximálny počet stiahnutých súborov v jednom behu (limit externých volaní). */
const MAX_FILES_PER_RUN = 450;

/**
 * Dopočíta denné extrémy pre najnovší nedokončený minulý deň.
 * Jeden beh spracuje jeden deň (po častiach), takže sa nikdy neprekročí
 * limit externých volaní — pravidelné spúšťanie archív postupne doplní.
 */
export async function backfillDailyExtremes(
  supabase: SupabaseClient,
): Promise<{ days: string[]; processed: number; remaining: number }> {
  const { data: rows } = await supabase
    .from("daily_temp_extremes")
    .select("day, processed_files");

  const doneCount = new Map<string, number>();
  for (const r of rows ?? []) {
    doneCount.set(r.day as string, ((r.processed_files as string[] | null) ?? []).length);
  }

  const days: string[] = [];
  let processed = 0;
  let remaining = 0;

  for (let offset = -1; offset >= -MAX_DAYS_BACK; offset--) {
    if (processed >= MAX_FILES_PER_RUN) break;
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Bratislava",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(Date.now() + offset * 86_400_000));
    if ((doneCount.get(iso) ?? 0) >= completeFiles(iso)) continue;

    // Deň dokončíme po častiach v rámci jedného behu, kým je rozpočet volaní.
    let guard = 0;
    for (;;) {
      const result = await updateDailyExtremes(supabase, offset);
      if (result.processed === 0) {
        remaining += result.remaining;
        break; // deň už nie je v archíve alebo je hotový
      }
      processed += result.processed;
      if (!days.includes(iso)) days.push(iso);
      remaining = result.remaining;
      if (result.remaining === 0) break;
      if (processed >= MAX_FILES_PER_RUN || ++guard > 10) break;
    }
  }

  return { days, processed, remaining };
}