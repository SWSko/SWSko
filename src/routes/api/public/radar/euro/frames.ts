import { createFileRoute } from "@tanstack/react-router";

/** Časová os mozaiky radaru strednej Európy. */
export const Route = createFileRoute("/api/public/radar/euro/frames")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { listEuroFrames } = await import("@/lib/euro-radar.server");
          const frames = await listEuroFrames(6);
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=120, stale-while-revalidate=300" } },
          );
        } catch (e) {
          console.error("[euro/frames] zlyhalo", e);
          return Response.json(
            { frames: [], error: "Zdroje radaru sú dočasne nedostupné." },
            { status: 200, headers: { "cache-control": "public, max-age=30" } },
          );
        }
      },
    },
  },
});
