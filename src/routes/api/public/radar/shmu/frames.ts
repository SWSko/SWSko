import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných radarových snímkov SHMÚ (opendata). */
export const Route = createFileRoute("/api/public/radar/shmu/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { listShmuFrames } = await import("@/lib/shmu-radar.server");
          const frames = await listShmuFrames(8);
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=60" } },
          );
        } catch (e) {
          return Response.json(
            { frames: [], error: e instanceof Error ? e.message : "chyba" },
            { status: 502 },
          );
        }
      },
    },
  },
});
