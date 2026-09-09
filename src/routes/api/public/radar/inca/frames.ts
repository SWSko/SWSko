import { createFileRoute } from "@tanstack/react-router";

/** Posledné dostupné zrážkové snímky INCA (GeoSphere Austria). */
export const Route = createFileRoute("/api/public/radar/inca/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listIncaFrames } = await import("@/lib/inca-radar.server");
          const frames = await cached("inca-frames", 5 * 60 * 1000, () => listIncaFrames(6));
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=600" } },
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
