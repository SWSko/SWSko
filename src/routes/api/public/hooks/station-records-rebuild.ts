import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Denný prepočet rekordov staníc + čistenie starej histórie meraní. */
export const Route = createFileRoute("/api/public/hooks/station-records-rebuild")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("station-records-rebuild", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { rebuildStationRecords } = await import("@/lib/station-records.server");
          const result = await rebuildStationRecords(supabaseAdmin);
          return result;
        });
      },
    },
  },
});
