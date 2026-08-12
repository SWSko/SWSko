import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Postupné dopĺňanie denných teplotných extrémov za minulé dni z archívu SHMÚ. */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-backfill")({
  server: {
    handlers: {
      POST: async () => {
        return runJob("temp-extremes-backfill", async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { backfillDailyExtremes } = await import("@/lib/temp-extremes-backfill.server");
          const result = await backfillDailyExtremes(supabaseAdmin);
          return result;
        });
      },
    },
  },
});
