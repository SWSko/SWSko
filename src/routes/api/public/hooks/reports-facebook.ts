import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Každú hodinu: ak je aspoň 5 okresov s hlásením, uverejní mapu na Facebook. */
export const Route = createFileRoute("/api/public/hooks/reports-facebook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("reports-facebook", request, async () => {
          const { publishReportsToFacebook } = await import("@/lib/reports-facebook.server");
          const res = await publishReportsToFacebook({
            origin: process.env["SITE_URL"] ?? "https://swsko.sk",
          });
          return { ...res, quiet: !res.posted };
        });
      },
    },
  },
});
