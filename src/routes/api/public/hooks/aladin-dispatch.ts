import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/**
 * Každých 10 minút: ak ČHMÚ zverejnil nový úplný beh ALADIN, ktorý ešte nie je
 * spracovaný, spustí GitHub workflowy aladin.yml a aladin-upper.yml.
 */
export const Route = createFileRoute("/api/public/hooks/aladin-dispatch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const response = await runJob("aladin-dispatch", request, async () => {
          const { dispatchAladin } = await import("@/lib/aladin-dispatch.server");
          return dispatchAladin();
        });
        // tým istým budíkom sa dopĺňajú ročné štatistiky staníc; ich chyba nesmie zhodiť ALADIN
        if (response.ok) {
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { stationClimateTick } = await import("@/lib/station-climate.server");
            await stationClimateTick(supabaseAdmin);
          } catch (e) {
            console.error("station-climate", e);
          }
        }
        return response;
      },
    },
  },
});
