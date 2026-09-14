import { createFileRoute } from "@tanstack/react-router";

/** Posledné dostupné radarové snímky HungaroMet (OMSZ). */
export const Route = createFileRoute("/api/public/radar/omsz/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listOmszFrames } = await import("@/lib/omsz-radar.server");
          const frames = await cached("omsz-frames", 4 * 60 * 1000, async () => {
            let lastErr: unknown;
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                return await listOmszFrames(6);
              } catch (err) {
                lastErr = err;
              }
            }
            throw lastErr;
          });
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=240, stale-while-revalidate=600" } },
          );
        } catch (e) {
          return Response.json(
            { frames: [], error: e instanceof Error ? e.message : "chyba" },
            { status: 200, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});
