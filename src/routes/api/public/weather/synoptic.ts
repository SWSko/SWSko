import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/weather/synoptic")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { loadSharedSynopticData } = await import("@/lib/synoptic-cache.server");
          const data = await loadSharedSynopticData();
          return Response.json(data, {
            headers: { "cache-control": "public, max-age=900, stale-while-revalidate=1800" },
          });
        } catch (error) {
          return Response.json(
            { error: error instanceof Error ? error.message : "Synoptické dáta nie sú dostupné." },
            { status: 503, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});