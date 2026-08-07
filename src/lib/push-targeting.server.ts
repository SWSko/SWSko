import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PushRow } from "@/lib/notifications.server";

export type PushKind = "flash" | "forecast" | "article" | "storm";

type Admin = SupabaseClient<Database>;

const PREF_COLUMN: Record<PushKind, string> = {
  flash: "notif_flash",
  forecast: "notif_forecast",
  article: "notif_article",
  storm: "notif_storm",
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Returns the push subscriptions that should receive a notification of the
 * given kind. Anonymous subscriptions get everything; signed-in users are
 * filtered by their profile switches, and storm alerts additionally by their
 * favourite districts (no favourites = every district).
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
    { enabled: boolean; okresy: string[] }
  >();

  if (userIds.length) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, favorite_places, notif_flash, notif_forecast, notif_article, notif_storm",
      )
      .in("id", userIds);
    for (const p of profiles ?? []) {
      const row = p as unknown as Record<string, unknown>;
      const places = Array.isArray(row["favorite_places"])
        ? (row["favorite_places"] as { okres?: string }[])
        : [];
      prefs.set(p.id, {
        enabled: row[PREF_COLUMN[kind]] !== false,
        okresy: places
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
      if (kind === "storm" && pref.okresy.length > 0 && target) {
        return pref.okresy.includes(target);
      }
      return true;
    })
    .map((s) => ({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }));
}
