import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** O 22:00 (Bratislava) uverejní grafiku denných maxím na Facebook. */
export const Route = createFileRoute("/api/public/hooks/daily-max-facebook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("daily-max-facebook", request, async () => {
          const { localHour } = await import("@/lib/temp-window.server");
          if (localHour() !== 22) {
            return { posted: false, reason: "not-scheduled-hour", quiet: true };
          }
          const { publishDailyMaxToFacebook } = await import("@/lib/daily-max-facebook.server");
          return {
            ...(await publishDailyMaxToFacebook({
              origin: process.env["SITE_URL"] ?? "https://swsko.sk",
            })),
          };
        });
      },
    },
  },
});
