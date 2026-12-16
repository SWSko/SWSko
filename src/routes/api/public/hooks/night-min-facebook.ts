import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** O 8:00 (Bratislava) uverejní grafiku nočných miním na Facebook. */
export const Route = createFileRoute("/api/public/hooks/night-min-facebook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("night-min-facebook", request, async () => {
          const { localHour } = await import("@/lib/temp-window.server");
          if (localHour() !== 8) {
            return { posted: false, reason: "not-scheduled-hour", quiet: true };
          }
          const { publishNightMinToFacebook } = await import("@/lib/daily-max-facebook.server");
          return {
            ...(await publishNightMinToFacebook({
              origin: process.env["SITE_URL"] ?? "https://swsko.sk",
            })),
          };
        });
      },
    },
  },
});
