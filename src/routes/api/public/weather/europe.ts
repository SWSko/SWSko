import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/weather/europe")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { fetchEuObservations } = await import("@/lib/eu-observations.server");
          const observations = await fetchEuObservations();
          return Response.json(observations, {
            headers: { "cache-control": "public, max-age=600, stale-while-revalidate=1200" },
          });
        } catch (error) {
          console.error("Failed to load European observations", error);
          return Response.json([], { status: 502 });
        }
      },
    },
  },
});