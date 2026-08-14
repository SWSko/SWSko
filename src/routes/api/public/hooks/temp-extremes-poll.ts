import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelný prepočet denných teplotných extrémov zo SHMÚ archívu. */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("temp-extremes-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { updateDailyExtremes } = await import("@/lib/temp-extremes.server");
          const result = await updateDailyExtremes(supabaseAdmin);
          return result;
        });
      },
    },
  },
});
