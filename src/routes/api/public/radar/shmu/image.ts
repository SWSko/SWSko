import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^\d{8}\/T_[A-Z0-9_]+\d{14}\.hdf$/;

/** PNG prekryv jedného radarového snímku SHMÚ (s cache v pamäti servera). */
export const Route = createFileRoute("/api/public/radar/shmu/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const explicit = FILE_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { listShmuFrames, fetchShmuGrid, renderShmuPng } = await import(
            "@/lib/shmu-radar.server"
          );
          let file = param;
          if (!explicit) {
            const frames = await listShmuFrames(1);
            if (!frames.length) return new Response("žiadny snímok", { status: 502 });
            file = frames[frames.length - 1].file;
          }
          // Súbor s konkrétnym časom sa už nikdy nemení – držíme ho dlho.
          const { value, meta } = await cachedBinary(`radar-png:${file}`, 60 * 60 * 1000, async () => {
            const grid = await fetchShmuGrid(file);
            return {
              value: renderShmuPng(grid, 2),
              meta: {
                time: grid.time,
                bounds: `${grid.bounds.south},${grid.bounds.west},${grid.bounds.north},${grid.bounds.east}`,
              },
            };
          });

          const etag = `W/"${file}"`;
          if (request.headers.get("if-none-match") === etag) {
            return new Response(null, { status: 304, headers: { etag } });
          }

          return new Response(value.slice().buffer as unknown as BodyInit, {
            headers: {
              "content-type": "image/png",
              etag,
              "cache-control": explicit
                ? "public, max-age=86400, immutable"
                : "public, max-age=120, stale-while-revalidate=600",
              "x-radar-time": meta.time,
              "x-radar-bounds": meta.bounds,
            },
          });
        } catch (e) {
          return new Response(e instanceof Error ? e.message : "chyba", { status: 502 });
        }
      },
    },
  },
});
