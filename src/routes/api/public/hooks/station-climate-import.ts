import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Mesačné klimatologické údaje staníc zo SHMÚ (nové alebo opravené mesiace). */
export const Route = createFileRoute("/api/public/hooks/station-climate-import")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        runJob("station-climate-import", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { importStationClimate } = await import("@/lib/station-climate.server");
          return importStationClimate(supabaseAdmin);
        }),
    },
  },
});
