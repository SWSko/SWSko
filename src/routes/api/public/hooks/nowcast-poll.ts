import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Kontrola krátkodobej predpovede zrážok a push upozornenie „zrážky do ~30 min“. */
export const Route = createFileRoute("/api/public/hooks/nowcast-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("nowcast-poll", request, async () => {
          const { runNowcastPoll } = await import("@/lib/nowcast-poll.server");
          return runNowcastPoll();
        });
      },
    },
  },
});
