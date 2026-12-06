import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelná kontrola teplotných extrémov (horúčava aj mráz) a automatické hlásenia do mapy. */
export const Route = createFileRoute("/api/public/hooks/heat-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("heat-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const origin = new URL(request.url).origin;
          const { detectHeat } = await import("@/lib/heat.server");
          const { detectFrost } = await import("@/lib/frost.server");
          const { detectFrostPush } = await import("@/lib/frost-push.server");
          const [heat, frost, frostPush] = await Promise.all([
            detectHeat(supabaseAdmin, origin),
            detectFrost(supabaseAdmin, origin),
            detectFrostPush(supabaseAdmin, origin),
          ]);
          return { heat, frost, frostPush };
        });
      },
    },
  },
});
