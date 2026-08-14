import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Večerné automatické vygenerovanie denného súhrnu počasia do Aktualít
 *  a automatické zverejnenie na Facebook, ak sú nastavené credentials. */
export const Route = createFileRoute("/api/public/hooks/daily-summary")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("daily-summary", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { generateDailySummary } = await import("@/lib/daily-summary.server");
          return generateDailySummary(supabaseAdmin, 0, {
            publishToFacebook: true,
            origin: process.env["SITE_URL"] ?? "https://swsko.sk",
          });
        });
      },
    },
  },
});

