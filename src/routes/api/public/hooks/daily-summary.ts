import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Večerné automatické vygenerovanie denného súhrnu počasia do Aktualít. */
export const Route = createFileRoute("/api/public/hooks/daily-summary")({
  server: {
    handlers: {
      POST: async () => {
        return runJob("daily-summary", async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { generateDailySummary } = await import("@/lib/daily-summary.server");
          return generateDailySummary(supabaseAdmin);
        });
      },
    },
  },
});
