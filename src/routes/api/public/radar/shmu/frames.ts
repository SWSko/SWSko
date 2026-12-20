import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných radarových snímkov SHMÚ (opendata) s krátkou server cache. */
export const Route = createFileRoute("/api/public/radar/shmu/frames")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { cached } = await import("@/lib/server-cache");
          const { listShmuFrames, parseShmuProduct } = await import("@/lib/shmu-radar.server");
          // ?p=zmax (maximum odrazivosti) alebo predvolene CAPPI 2 km
          const product = parseShmuProduct(new URL(request.url).searchParams.get("p"));
          const frames = await cached(`shmu-frames:${product}`, 45 * 1000, () =>
            listShmuFrames(8, product),
          );
          // Predohrev najnovšieho snímku: nakresliť a uložiť do úložiska skôr, než oň požiada mapa.
          const last = frames[frames.length - 1];
          if (last) {
            void (async () => {
              const store = await import("@/lib/radar-store.server");
              const key = store.radarKey(last.file);
              if (await store.isStored(key)) return;
              const { cachedBinary } = await import("@/lib/binary-cache.server");
              const { fetchShmuGrid, renderShmuPng } = await import("@/lib/shmu-radar.server");
              const { value } = await cachedBinary(
                `radar-png:${last.file}`,
                60 * 60 * 1000,
                async () => {
                  const grid = await fetchShmuGrid(last.file);
                  return { value: renderShmuPng(grid, 2), meta: {} };
                },
              );
              await store.storeRadarPng(key, value);
            })().catch(() => {});
          }
          return Response.json(
            { frames },
            { headers: { "cache-control": "public, max-age=45, stale-while-revalidate=300" } },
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
