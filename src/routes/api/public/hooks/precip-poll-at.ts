import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelná kontrola radarových zrážok a automatické hlásenia „Dážď“ / „Silný dážď“ (AT). */
export const Route = createFileRoute("/api/public/hooks/precip-poll-at")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("precip-poll-at", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectPrecip } = await import("@/lib/precip.server");
          const result = await detectPrecip(supabaseAdmin, new URL(request.url).origin, "AT");
          return result;
        });
      },
    },
  },
});
