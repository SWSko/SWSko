import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isStaff } from "@/lib/staff-check";

type PublishReportsResult =
  | { ok: true; postId: string; okresy: number; reports: number; windOkresy: number }
  | {
      ok: false;
      error: string;
      okresy: number;
      reports: number;
      windOkresy: number;
      reason?: string;
    };

/**
 * Ručné spustenie: hodinový príspevok (radar + situácia) na Facebook.
 *
 * Volá presne ten istý hook ako cron (`/api/public/hooks/hourly-facebook`),
 * takže sa beh zapíše do denníka úloh a správa sa identicky ako automatický.
 */
export const publishReportsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PublishReportsResult> => {
    const fail = (error: string, reason?: string): PublishReportsResult => ({
      ok: false,
      error,
      okresy: 0,
      reports: 0,
      windOkresy: 0,
      ...(reason ? { reason } : {}),
    });
    if (!(await isStaff(context))) return fail("Nemáš oprávnenie.");
    try {
      const { runJobLogged } = await import("@/lib/job-runs.server");
      const outcome = await runJobLogged("hourly-facebook", async () => {
        const { publishHourlyToFacebook } = await import("@/lib/hourly-facebook.server");
        return await publishHourlyToFacebook({
          origin: process.env["SITE_URL"] ?? "https://swsko.sk",
          force: true,
        });
      });
      if (!outcome.ok) return fail(outcome.error);
      const res = outcome.result as {
        posted?: boolean;
        reason?: string;
        postId?: string;
        okresy?: number;
        storms?: number;
        windOkresy?: number;
      };
      if (!res.posted) {
        return {
          ok: false,
          error: `Príspevok nebol vytvorený: ${res.reason ?? "neznámy dôvod"}`,
          okresy: res.okresy ?? 0,
          reports: res.storms ?? 0,
          windOkresy: res.windOkresy ?? 0,
          ...(res.reason ? { reason: res.reason } : {}),
        };
      }
      return {
        ok: true,
        postId: res.postId!,
        okresy: res.okresy ?? 0,
        reports: res.storms ?? 0,
        windOkresy: res.windOkresy ?? 0,
      };
    } catch (err) {
      return fail(err instanceof Error ? err.message : "Neznáma chyba");
    }
  });

/** Stav prepínača automatického uverejňovania na Facebook. */
export const getFbAutoEnabledFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isStaff(context))) throw new Error("Nemáš oprávnenie.");
    const { FB_AUTO_KEY } = await import("@/lib/fb-auto.server");
    const { data } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", FB_AUTO_KEY)
      .maybeSingle();
    const { FB_INTERVAL_KEY } = await import("@/lib/fb-auto.server");
    const { data: iv } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", FB_INTERVAL_KEY)
      .maybeSingle();
    const interval = Number(iv?.value);
    return {
      enabled: !(data?.value === false || data?.value === "false"),
      interval: [30, 60, 120, 180, 360].includes(interval) ? interval : 30,
    };
  });

/** Zapne alebo vypne automatické uverejňovanie na Facebook. */
export const setFbAutoEnabledFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        enabled: z.boolean(),
        interval: z
          .union([z.literal(30), z.literal(60), z.literal(120), z.literal(180), z.literal(360)])
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!(await isStaff(context))) throw new Error("Nemáš oprávnenie.");
    const { FB_AUTO_KEY } = await import("@/lib/fb-auto.server");
    const { error } = await context.supabase.from("site_settings").upsert({
      key: FB_AUTO_KEY,
      value: data.enabled,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    if (data.interval) {
      const { FB_INTERVAL_KEY } = await import("@/lib/fb-auto.server");
      const { error: e2 } = await context.supabase.from("site_settings").upsert({
        key: FB_INTERVAL_KEY,
        value: data.interval,
        updated_at: new Date().toISOString(),
      });
      if (e2) throw e2;
    }
    return { enabled: data.enabled, interval: data.interval ?? 30 };
  });
