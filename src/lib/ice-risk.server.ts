import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { DISTRICT_CENTERS } from "./district-centers";
import {
  ICE_RISK_JAV,
  ICE_RISK_MS,
  ICE_TRIGGER_JAV,
  iceRiskReason,
  iceRiskTitle,
  nearestStation,
  type IceRisk,
} from "./ice-risk";
import { activeReportsFilter } from "./report-validity";

type AdminClient = SupabaseClient<Database>;

/** Po vydaní sa pre okres hodinu nevydá nové – zmazané varovanie sa tak samo nevráti. */
const REISSUE_MINUTES = 60;

/**
 * Platné hlásenia mrholenia, dažďa či mrznúceho dažďa od ľudí + chlad na najbližšej stanici SHMÚ → riziko poľadovice
 * pre celý okres. Volá sa hneď po hlásení aj z pravidelnej úlohy (ak začne mrznúť neskôr).
 * Push odchádza, len ak jav nahlásil prihlásený používateľ.
 */
export async function detectIceRisk(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ reports: number; issued: number; sent: number }> {
  const now = Date.now();
  const { data, error } = await supabaseAdmin
    .from("reports")
    .select("typ_javu, okres, lat, lon, lokalita, created_at, author_id")
    .eq("country", "SK")
    .in("typ_javu", ICE_TRIGGER_JAV)
    .eq("is_auto", false)
    .or(activeReportsFilter(now))
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  if (!data?.length) return { reports: 0, issued: 0, sent: 0 };

  const { loadDistricts, resolveOkres } = await import("./lightning.server");
  const { fetchShmuReadings } = await import("./shmu-current.server");
  const [districts, readings] = await Promise.all([loadDistricts(origin), fetchShmuReadings()]);

  // na okres jedno riziko; najnovšie hlásenie určuje platnosť
  const found = new Map<
    string,
    { reason: string; at: number; lat: number; lon: number; lokalita: string; push: boolean }
  >();
  for (const r of data) {
    const center = DISTRICT_CENTERS.find((d) => d.name === r.okres);
    const lat = r.lat ?? center?.lat;
    const lon = r.lon ?? center?.lon;
    if (lat == null || lon == null) continue;
    // okres podľa polohy, nie podľa textu z prehliadača; bez polohy len známy názov
    const okres = r.lat != null ? resolveOkres(districts, lat, lon) : center!.name;
    if (!okres) continue;
    const reason = iceRiskReason(r.typ_javu, nearestStation(lat, lon, readings, now));
    if (!reason) continue;
    const prev = found.get(okres);
    if (prev) prev.push ||= !!r.author_id;
    else
      found.set(okres, {
        reason,
        at: Date.parse(r.created_at),
        lat,
        lon,
        lokalita: r.lokalita,
        push: !!r.author_id,
      });
  }
  if (!found.size) return { reports: data.length, issued: 0, sent: 0 };

  const { data: rows, error: activeError } = await supabaseAdmin
    .from("reports")
    .select("id, okres, valid_until")
    .eq("country", "SK")
    .eq("is_auto", true)
    .eq("typ_javu", ICE_RISK_JAV)
    .gte("valid_until", new Date(now).toISOString());
  if (activeError) throw activeError;
  const active = new Map((rows ?? []).map((r) => [r.okres, r]));

  const { claimPushSlot, selectSubscribers } = await import("./push-targeting.server");
  let issued = 0;
  let sent = 0;
  for (const [okres, f] of found) {
    const until = f.at + ICE_RISK_MS;
    const running = active.get(okres);
    if (running) {
      if (Date.parse(running.valid_until!) >= until) continue;
      const { error: upError } = await supabaseAdmin
        .from("reports")
        .update({ valid_until: new Date(until).toISOString() })
        .eq("id", running.id);
      if (upError) throw upError;
      continue;
    }
    if (!(await claimPushSlot(supabaseAdmin, `SK:ice-risk:${okres}`, REISSUE_MINUTES))) continue;
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          typ_javu: ICE_RISK_JAV,
          lokalita: f.lokalita,
          okres,
          text_hlasenia: `Riziko poľadovice v celom okrese ${okres} – ${f.reason}.`,
          author_id: null,
          author_name: "SWS",
          lat: f.lat,
          lon: f.lon,
          is_auto: true,
          valid_until: new Date(until).toISOString(),
          auto_key: `poladovica:${okres}:${Math.floor(now / (REISSUE_MINUTES * 60_000))}`,
        },
        { onConflict: "auto_key", ignoreDuplicates: true },
      )
      .select("id");
    if (insertError) throw insertError;
    if (!inserted?.length) continue;
    issued++;
    if (!f.push) continue;

    const title = iceRiskTitle(okres);
    const body = `${f.reason.charAt(0).toUpperCase()}${f.reason.slice(1)}. Na cestách a chodníkoch môže byť šmykľavo.`;
    await supabaseAdmin.from("notifications").insert({ type: "report", title, body, url: "/" });
    const subs = await selectSubscribers(supabaseAdmin, "nowcast", okres, {
      country: "SK",
      areaWarning: true,
    });
    if (!subs.length) continue;
    const { sendPushToAll } = await import("./notifications.server");
    const result = await sendPushToAll(
      subs,
      { title, body, url: "/" },
      { urgency: "high", ttl: 2 * 3600, area: okres },
    );
    if (result.removed.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", result.removed);
    }
    sent += result.sent;
  }
  return { reports: data.length, issued, sent };
}

/** Práve platné automatické riziká; zmazaním záznamu v hláseniach varovanie zmizne. */
export async function loadIceRisks(supabaseAdmin: AdminClient): Promise<IceRisk[]> {
  const { data, error } = await supabaseAdmin
    .from("reports")
    .select("okres, text_hlasenia, valid_until")
    .eq("country", "SK")
    .eq("is_auto", true)
    .eq("typ_javu", ICE_RISK_JAV)
    .gte("valid_until", new Date().toISOString());
  if (error) throw error;
  return (data ?? []).flatMap((r) =>
    r.okres && r.valid_until
      ? [
          {
            okres: r.okres,
            reason: (r.text_hlasenia?.split(" – ")[1] ?? "hlásené zrážky a mráz").replace(
              /\.$/,
              "",
            ),
            until: r.valid_until,
          },
        ]
      : [],
  );
}
