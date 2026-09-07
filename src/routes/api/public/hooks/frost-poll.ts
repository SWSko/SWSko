import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Pravidelná kontrola mrazu (teplota pod 0 °C) a automatické hlásenia do mapy. */
export const Route = createFileRoute("/api/public/hooks/frost-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("frost-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectFrost } = await import("@/lib/frost.server");
          const result = await detectFrost(supabaseAdmin, new URL(request.url).origin);
          return result;
        });
      },
    },
  },
});
