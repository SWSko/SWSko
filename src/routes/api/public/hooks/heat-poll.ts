import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/**
 * Pravidelná kontrola teplotných extrémov: horúčava ide ako hlásenie do mapy,
 * mráz len ako push používateľom so zapnutým upozornením (do mapy sa nepridáva).
 */
export const Route = createFileRoute("/api/public/hooks/heat-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("heat-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const origin = new URL(request.url).origin;
          const { detectHeat } = await import("@/lib/heat.server");
          const { detectFrostPush } = await import("@/lib/frost-push.server");
          const { detectQuakePush } = await import("@/lib/quake-push.server");
          const [heat, frostPush, quakePush] = await Promise.all([
            detectHeat(supabaseAdmin, origin),
            detectFrostPush(supabaseAdmin, origin),
            // výpadok katalógu EMSC nesmie zhodiť horúčavu a mráz
            detectQuakePush(supabaseAdmin, origin).catch((e: unknown) => ({
              error: e instanceof Error ? e.message : String(e),
            })),
          ]);
          return { heat, frostPush, quakePush };
        });
      },
    },
  },
});
