import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelná kontrola vysokých teplôt a automatické hlásenia do mapy. */
export const Route = createFileRoute("/api/public/hooks/heat-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("heat-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectHeat } = await import("@/lib/heat.server");
          const result = await detectHeat(supabaseAdmin, new URL(request.url).origin);
          return result;
        });
      },
    },
  },
});
