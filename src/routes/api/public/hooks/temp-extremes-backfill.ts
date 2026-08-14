import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Postupné dopĺňanie denných teplotných extrémov za minulé dni z archívu SHMÚ. */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-backfill")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("temp-extremes-backfill", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { backfillDailyExtremes } = await import("@/lib/temp-extremes-backfill.server");
          const result = await backfillDailyExtremes(supabaseAdmin);
          return result;
        });
      },
    },
  },
});
