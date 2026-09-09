import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných radarových snímkov ČHMÚ (opendata) s krátkou server cache. */
export const Route = createFileRoute("/api/public/radar/chmi/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listChmiFrames } = await import("@/lib/chmi-radar.server");
          const frames = await cached("chmi-frames", 60 * 1000, () => listChmiFrames(8));
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" } },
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
