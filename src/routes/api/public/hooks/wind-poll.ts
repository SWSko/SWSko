import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/**
 * Pravidelné čítanie nárazov vetra zo SHMÚ. Ukladá merania nad prahom a
 * spúšťa automatické hlásenia, flash news a push upozornenia.
 */
export const Route = createFileRoute("/api/public/hooks/wind-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("wind-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectWind } = await import("@/lib/wind.server");
          const result = await detectWind(supabaseAdmin, new URL(request.url).origin);
          return result;
        });
      },
    },
  },
});
