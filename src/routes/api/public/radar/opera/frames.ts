import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných celoeurópskych radarových snímkov OPERA. */
export const Route = createFileRoute("/api/public/radar/opera/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listOperaFrames } = await import("@/lib/opera-radar.server");
          const frames = await cached("opera-frames", 60 * 1000, () => listOperaFrames(12));
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" } },
          );
        } catch (e) {
          return Response.json({ frames: [], error: e instanceof Error ? e.message : "chyba" });
        }
      },
    },
  },
});
