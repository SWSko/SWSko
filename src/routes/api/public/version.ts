import { createFileRoute } from "@tanstack/react-router";
import { BUILD_ID } from "@/lib/build-id";
import { APP_VERSION, CHANGELOG } from "@/lib/changelog";

export const Route = createFileRoute("/api/public/version")({
  server: {
    handlers: {
      GET: async () =>
        new Response(
          JSON.stringify({
            version: APP_VERSION,
            buildId: BUILD_ID,
            changelog: CHANGELOG.slice(0, 5),
          }),
          {
            headers: {
              "content-type": "application/json",
              "cache-control": "no-store, max-age=0",
            },
          },
        ),
    },
  },
});
