import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelné ukladanie aktuálnych meraní staníc do histórie (grafy za 24 h). */
export const Route = createFileRoute("/api/public/hooks/station-history-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("station-history-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { snapshotStations } = await import("@/lib/station-history.server");
          const result = await snapshotStations(supabaseAdmin);
          return result;
        });
      },
    },
  },
});
