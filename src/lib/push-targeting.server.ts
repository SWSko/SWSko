import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PushRow } from "@/lib/notifications.server";
import { okresWithNeighbors, normalizeOkres } from "@/lib/okres-neighbors";

export type PushKind = "flash" | "forecast" | "article" | "storm" | "report" | "wind";

type Admin = SupabaseClient<Database>;

const PREF_COLUMN: Record<PushKind, string> = {
  flash: "notif_flash",
  forecast: "notif_forecast",
  article: "notif_article",
  storm: "notif_storm",
  report: "notif_report",
  wind: "notif_wind",
};

const normalize = normalizeOkres;

/**
 * Returns the push subscriptions that should receive a notification of the
 * given kind. Anonymous subscriptions get everything; signed-in users are
 * filtered by their profile switches. Location-bound alerts (storms and user
 * reports) additionally match the user's home district *and every directly
 * neighbouring district*; without a home district the favourite places are
 * used, and without those the user receives alerts from everywhere.
 */
export async function selectSubscribers(
  supabaseAdmin: Admin,
  kind: PushKind,
  okres?: string | null,
): Promise<PushRow[]> {
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth, user_id")
    .limit(5000);
  if (!subs?.length) return [];

  const userIds = [...new Set(subs.map((s) => s.user_id).filter(Boolean))] as string[];
  const prefs = new Map<
    string,
    { enabled: boolean; okresy: string[]; allOkresy: boolean }
  >();

  if (userIds.length) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, favorite_places, home_okres, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind",
      )
      .in("id", userIds);
    for (const p of profiles ?? []) {
      const row = p as unknown as Record<string, unknown>;
      const places = Array.isArray(row["favorite_places"])
        ? (row["favorite_places"] as { okres?: string }[])
        : [];
      const home = typeof row["home_okres"] === "string" ? (row["home_okres"] as string) : "";
      prefs.set(p.id, {
        enabled: row[PREF_COLUMN[kind]] !== false,
        allOkresy: row["notif_storm_all"] === true,
        okresy: home
          ? okresWithNeighbors(home)
          : places
              .map((pl) => (typeof pl?.okres === "string" ? normalize(pl.okres) : ""))
              .filter(Boolean),
      });
    }
  }

  const target = okres ? normalize(okres) : "";

  return subs
    .filter((s) => {
      if (!s.user_id) return true;
      const pref = prefs.get(s.user_id);
      if (!pref) return true;
      if (!pref.enabled) return false;
      if (
        (kind === "storm" || kind === "report" || kind === "wind") &&
        pref.okresy.length > 0 &&
        target
      ) {
        // "Búrky z celého Slovenska" obchádza okresový filter, ale len pre búrky
        if (kind === "storm" && pref.allOkresy) return true;
        return pref.okresy.includes(target);
      }
      return true;
    })
    .map((s) => ({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }));
}
