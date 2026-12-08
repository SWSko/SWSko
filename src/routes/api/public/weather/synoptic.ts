import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/weather/synoptic")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const domain = new URL(request.url).searchParams.get("domain") ?? "region";
        if (domain !== "region" && domain !== "europe") return Response.json({ error: "Invalid domain" }, { status: 400 });
        try {
          const { loadSharedSynopticData } = await import("@/lib/synoptic-cache.server");
          const { edgeCached } = await import("@/lib/server-cache");
          let source = "fresh";
          const data = await edgeCached(`shared-synoptic-${domain}`, 60_000, () => loadSharedSynopticData(domain), {
            onSource: (s) => {
              source = s;
            },
          });
          return Response.json(data, {
            headers: { "cache-control": "public, max-age=900, stale-while-revalidate=1800", "x-sws-cache": source },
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