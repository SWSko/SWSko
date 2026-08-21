import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Každú celú hodinu: radar + krátky text o aktuálnej situácii na Facebook. */
export const Route = createFileRoute("/api/public/hooks/hourly-facebook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // ručné spustenie z administrácie posiela { force: true }
        let force = false;
        try {
          const body = (await request.clone().json()) as { force?: boolean };
          force = body?.force === true;
        } catch {
          /* prázdne telo — bežný cron beh */
        }
        return runJob("hourly-facebook", request, async () => {
          const { publishHourlyToFacebook } = await import("@/lib/hourly-facebook.server");
          return await publishHourlyToFacebook({
            origin: process.env["SITE_URL"] ?? "https://swsko.sk",
            force,
          });
        });
      },
    },
  },
});
