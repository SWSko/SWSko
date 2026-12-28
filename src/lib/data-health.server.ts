import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { findIssues, nextState, type HealthInput, type HealthState } from "./data-health";
import { bratislavaHour } from "./forecast-eval";
import { HEARTBEAT_PREFIX } from "./job-runs.server";
import { isJobStale } from "./job-stale";

type Admin = SupabaseClient<Database>;
export const DATA_HEALTH_KEY = "data-health";

/** Najnovšia hodnota stĺpca; undefined, ak sa nedala zistiť (napr. tabuľka ešte neexistuje). */
async function newest(
  admin: Admin,
  table: string,
  column: string,
): Promise<string | null | undefined> {
  const { data, error } = await (admin as unknown as SupabaseClient)
    .from(table)
    .select(column)
    .order(column, { ascending: false })
    .limit(1);
  if (error) return undefined;
  return ((data as unknown as Record<string, string>[])[0]?.[column] ?? null) as string | null;
}

async function jobProblems(admin: Admin): Promise<HealthInput["jobs"]> {
  const [beats, failures] = await Promise.all([
    admin.from("site_settings").select("key, value").like("key", `${HEARTBEAT_PREFIX}%`),
    admin
      .from("job_runs")
      .select("job, created_at")
      .eq("ok", false)
      .gte("created_at", new Date(Date.now() - 50 * 3_600_000).toISOString())
      // práve bežiaca úloha má dočasne ok = false
      .lt("created_at", new Date(Date.now() - 8 * 60_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  return (beats.data ?? [])
    .map((b) => ({
      job: b.key.slice(HEARTBEAT_PREFIX.length),
      at: (b.value as { at?: string } | null)?.at ?? null,
    }))
    .filter((j) => j.job !== "test")
    .map(({ job, at }) => ({
      job,
      stale: isJobStale(job, at),
      // zlyhal práve posledný beh: tiché úspešné behy sa nezapisujú, no čas spustenia posunú
      failed:
        !!at &&
        (failures.data ?? []).some(
          (f) => f.job === job && Date.parse(f.created_at) >= Date.parse(at) - 60_000,
        ),
    }));
}

/** Skontroluje čerstvosť dát a úloh, uloží stav pre administráciu a tímu pošle push. */
export async function checkDataHealth(admin: Admin): Promise<{ open: number; notified: number }> {
  const [stanice, cz, at, pl, hu, dennyZaznam, rekordy, extremy, jobs, prev] = await Promise.all([
    newest(admin, "station_history", "measured_at"),
    newest(admin, "cz_station_history", "measured_at"),
    newest(admin, "at_station_history", "measured_at"),
    newest(admin, "pl_station_history", "measured_at"),
    newest(admin, "hu_station_history", "measured_at"),
    newest(admin, "station_daily_log", "updated_at"),
    newest(admin, "station_records", "updated_at"),
    newest(admin, "station_daily_extremes", "day"),
    jobProblems(admin),
    admin.from("site_settings").select("value").eq("key", DATA_HEALTH_KEY).maybeSingle(),
  ]);
  if (prev.error) throw new Error(prev.error.message);
  const issues = findIssues({
    latest: { stanice, cz, at, pl, hu, dennyZaznam, rekordy, extremy },
    jobs,
  });
  const { state, notify } = nextState(
    (prev.data?.value as HealthState | undefined) ?? null,
    issues,
    bratislavaHour(new Date()),
  );
  const { error } = await admin
    .from("site_settings")
    .upsert({ key: DATA_HEALTH_KEY, value: state, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  if (notify.length) {
    const { pushToStaff } = await import("./staff-push.server");
    await pushToStaff(
      admin,
      {
        title: "Na webe sa neobnovujú dáta",
        body: notify.slice(0, 3).join(" · ") + (notify.length > 3 ? ` a ďalšie` : ""),
        url: "/admin/statistiky",
      },
      { urgency: "normal", ttl: 6 * 3600 },
    );
  }
  return { open: issues.length, notified: notify.length };
}
