import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelná kontrola radarových zrážok a automatické hlásenia „Dážď“ / „Silný dážď“. */
export const Route = createFileRoute("/api/public/hooks/precip-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("precip-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectPrecip } = await import("@/lib/precip.server");
          const origin = new URL(request.url).origin;
          const { runRainAlerts } = await import("@/lib/rain-alerts.server");
          const [result, rainAlerts] = await Promise.all([
            detectPrecip(supabaseAdmin, origin),
            runRainAlerts(supabaseAdmin, origin).catch((e: unknown) => ({
              error: e instanceof Error ? e.message : String(e),
            })),
          ]);
          return { ...result, rainAlerts };
        });
      },
    },
  },
});
