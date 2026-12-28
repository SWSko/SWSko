import { allRows } from "@/lib/all-rows";
import type { PushStats, ReportStats, StationHealthStats } from "@/lib/admin-stats";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { summarizeHealth, type StationHealthRow } from "@/lib/station-health";

/** Súhrny pre administráciu. Volať len po overení role admin/moderátor. */

export async function loadReportStats(days: number): Promise<ReportStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("admin_report_stats", { _days: days });
  if (error) throw new Error(error.message);
  return data as unknown as ReportStats;
}

export async function loadStationHealth(): Promise<StationHealthStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows: StationHealthRow[] = [];
  for (let from = 0; from < 10_000; from += 1000) {
    const { data, error } = await supabaseAdmin
      .rpc("admin_station_health")
      .order("country")
      .order("station_id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(
      ...((data ?? []) as StationHealthRow[]).map((r) => ({
        ...r,
        n24: Number(r.n24),
        temp24: Number(r.temp24),
      })),
    );
    if ((data?.length ?? 0) < 1000) break;
  }
  const now = Date.now();
  return {
    checkedAt: new Date(now).toISOString(),
    countries: summarizeHealth(rows, now, {
      // história staníc ukladá slovenské stanice pod kľúčom „shmu-<indikatív>“
      SK: SHMU_STATIONS.map((s) => ({ id: `shmu-${s.id}`, name: s.name })),
    }),
  };
}

const PREFS = [
  "notif_storm",
  "notif_storm_all",
  "notif_wind",
  "notif_rain_nowcast",
  "notif_frost",
  "notif_report",
  "notif_flash",
  "notif_forecast",
  "notif_article",
] as const;

const tally = (list: string[]) => {
  const map = new Map<string, number>();
  for (const key of list) map.set(key, (map.get(key) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
};

export async function loadPushStats(): Promise<PushStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  const [subs, bell, cooldowns] = await Promise.all([
    allRows((from, to) =>
      supabaseAdmin
        .from("push_subscriptions")
        .select("user_id, created_at")
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabaseAdmin
        .from("notifications")
        .select("type")
        .gte("created_at", new Date(now - 86_400_000).toISOString())
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabaseAdmin
        .from("push_cooldowns")
        .select("key, sent_at")
        .order("sent_at", { ascending: false })
        .order("key")
        .range(from, to),
    ),
  ]);

  const list = subs;
  const userIds = [...new Set(list.map((s) => s.user_id).filter((id): id is string => !!id))];
  const profiles: Array<Record<string, unknown>> = [];
  for (let i = 0; i < userIds.length; i += 150) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select(
        `id, home_okres, home_country, notif_countries, quiet_hours_enabled, ${PREFS.join(", ")}`,
      )
      .in("id", userIds.slice(i, i + 150));
    if (error) throw new Error(error.message);
    profiles.push(...((data ?? []) as unknown as Array<Record<string, unknown>>));
  }

  const okresy = tally(profiles.map((p) => String(p["home_okres"] ?? "").trim()).filter(Boolean));
  const targeted = new Map<string, Set<string>>();
  const counts = new Map<string, number>();
  for (const row of cooldowns) {
    const [country, kind, ...rest] = row.key.split(":");
    if (!country || !kind) continue;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const set = targeted.get(kind) ?? new Set<string>();
    if (rest.length) set.add(`${rest.join(":")} (${country})`);
    targeted.set(kind, set);
  }
  const sent = cooldowns.map((c) => c.sent_at).sort();

  return {
    total: list.length,
    signedIn: list.filter((s) => s.user_id).length,
    anonymous: list.filter((s) => !s.user_id).length,
    users: userIds.length,
    new7: list.filter((s) => now - Date.parse(s.created_at) < 7 * 86_400_000).length,
    new30: list.filter((s) => now - Date.parse(s.created_at) < 30 * 86_400_000).length,
    prefs: PREFS.map((key) => ({ key, n: profiles.filter((p) => p[key] === true).length })),
    quiet: profiles.filter((p) => p["quiet_hours_enabled"] === true).length,
    countries: tally(
      profiles.flatMap((p) => {
        const chosen = p["notif_countries"];
        return Array.isArray(chosen) && chosen.length
          ? (chosen as string[])
          : [String(p["home_country"] ?? "SK")];
      }),
    ).map(([code, n]) => ({ code, n })),
    okresy: okresy.map(([okres, n]) => ({ okres, n })),
    noOkres: profiles.filter((p) => !String(p["home_okres"] ?? "").trim()).length,
    bell24: tally(bell.map((b) => b.type)).map(([type, n]) => ({ type, n })),
    targeted: [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([kind, n]) => ({
        kind,
        n,
        okresy: [...(targeted.get(kind) ?? [])].sort((a, b) => a.localeCompare(b, "sk")),
      })),
    targetedFrom: sent[0] ?? null,
  };
}
