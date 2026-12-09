import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { REPORT_PHOTO_HOURS } from "./report-photo";

const BUCKET = "snow-photos";
const PREFIX = "report/";
const URL_PART = "/api/public/report-photo/";

/**
 * Zmaže fotky hlásení staršie ako 24 hodín: súbor zo storage a odkaz z hlásenia.
 * Volá sa z pravidelného plánovača; bez starých fotiek je to jeden lacný dotaz.
 */
export async function purgeOldReportPhotos(
  supabaseAdmin: SupabaseClient<Database>,
): Promise<number> {
  const cutoff = new Date(Date.now() - REPORT_PHOTO_HOURS * 3_600_000).toISOString();
  const { data: rows, error } = await supabaseAdmin
    .from("reports")
    .select("id, obrazok_url")
    .like("obrazok_url", `%${URL_PART}%`)
    .lt("created_at", cutoff)
    .limit(100);
  if (error || !rows?.length) return 0;
  const names = rows
    .map((r) => r.obrazok_url?.split(URL_PART)[1] ?? "")
    .filter((n) => /^[0-9a-f-]{36}\.jpg$/.test(n));
  if (names.length) {
    await supabaseAdmin.storage.from(BUCKET).remove(names.map((n) => `${PREFIX}${n}`));
  }
  await supabaseAdmin
    .from("reports")
    .update({ obrazok_url: null })
    .in(
      "id",
      rows.map((r) => r.id),
    );
  return rows.length;
}
