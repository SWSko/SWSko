import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { fetchIconDistricts } from "@/lib/district-forecast.data";
import type { DistrictWarnings } from "@/lib/district-warnings";
import { bratislavaDay, bratislavaHour } from "@/lib/forecast-eval";
import { morningMessage, warningsFor } from "@/lib/morning-push";
import { normalizeOkres } from "@/lib/okres-neighbors";
import { okresToSlug } from "@/lib/okres-slug";

/** Súhrn odchádza medzi 7:00 a 8:00 (beh úlohy je každých 10 minút). */
const HOUR = 7;
/** Najviac okresov v jednom behu – zvyšok pošle ďalší beh v tej istej hodine. */
const PER_RUN = 15;
const PREFIX = "SK:morning:";

/** Ranný súhrn pre domovský okres (opt-in notif_morning), každý okres raz denne. */
export async function sendMorningDigest(
  supabaseAdmin: SupabaseClient<Database>,
  now = new Date(),
): Promise<Record<string, unknown>> {
  if (bratislavaHour(now) !== HOUR) return { reason: "not-scheduled-hour" };
  const { watchedMorningOkresy, selectSubscribers, claimPushSlot } =
    await import("./push-targeting.server");
  const wanted = await watchedMorningOkresy(supabaseAdmin);
  if (!wanted.length) return { okresy: 0, sent: 0 };

  const { data: done } = await supabaseAdmin
    .from("push_cooldowns")
    .select("key")
    .like("key", `${PREFIX}%`)
    .gte("sent_at", new Date(now.getTime() - 12 * 3600_000).toISOString());
  const already = new Set((done ?? []).map((r) => r.key));
  const left = wanted.filter((o) => !already.has(PREFIX + o)).slice(0, PER_RUN);
  if (!left.length) return { okresy: 0, sent: 0 };

  const today = bratislavaDay(now);
  const [model, setting] = await Promise.all([
    fetchIconDistricts(),
    supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "district_warnings")
      .maybeSingle(),
  ]);
  if (!model) return { reason: "no-model" };
  // bez upozornení radšej počkáme na ďalší beh, než poslať „bez výrazného rizika“
  if (setting.error) throw new Error(setting.error.message);
  const warnings = (setting.data?.value ?? null) as unknown as DistrictWarnings | null;
  const { sendPushToAll } = await import("./notifications.server");

  let sent = 0;
  let okresy = 0;
  for (const okres of left) {
    const district = model.districts.find((d) => normalizeOkres(d.name) === okres);
    const day = district?.days.find((d) => d.date === today);
    if (!district || !day) continue;
    const subs = await selectSubscribers(supabaseAdmin, "morning", okres, { country: "SK" });
    if (!subs.length) continue;
    if (!(await claimPushSlot(supabaseAdmin, PREFIX + okres, 12 * 60))) continue;
    const result = await sendPushToAll(
      subs,
      {
        ...morningMessage(district.name, day, warningsFor(warnings, district.name, today)),
        url: `/pocasie/${okresToSlug(district.name)}`,
      },
      { urgency: "normal", ttl: 3 * 3600, area: district.name },
    );
    if (result.removed.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", result.removed);
    }
    okresy++;
    sent += result.sent;
  }
  return { okresy, sent };
}
