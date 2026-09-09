import { createFileRoute } from "@tanstack/react-router";

/** Posledné dostupné zrážkové snímky INCA (GeoSphere Austria). */
export const Route = createFileRoute("/api/public/radar/inca/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listIncaFrames } = await import("@/lib/inca-radar.server");
          const frames = await cached("inca-frames", 5 * 60 * 1000, async () => {
            let lastErr: unknown;
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                return await listIncaFrames(6);
              } catch (err) {
                lastErr = err;
              }
            }
            throw lastErr;
          });
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=600" } },
          );
        } catch (e) {
          // Nepadáme na 502 — klient dostane prázdny zoznam a skúsi to neskôr.
          return Response.json(
            { frames: [], error: e instanceof Error ? e.message : "chyba" },
            { status: 200, headers: { "cache-control": "no-store" } },
          );
        }
      },

    },
  },
});
