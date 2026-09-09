import { createFileRoute } from "@tanstack/react-router";

/** Zoznam snímkov výškových radarových produktov (etop / CAPPI 2 km). */
export const Route = createFileRoute("/api/public/radar/level/frames")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const country = url.searchParams.get("c") === "CZ" ? "CZ" : "SK";
        const p = url.searchParams.get("p");
        const product = p === "etop" || p === "cappi" || p === "zmax" ? p : "etop";
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listLevelFrames } = await import("@/lib/radar-levels.server");
          const frames = await cached(`level-frames:${country}:${product}`, 60 * 1000, () =>
            listLevelFrames(country, product, 150),
          );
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
