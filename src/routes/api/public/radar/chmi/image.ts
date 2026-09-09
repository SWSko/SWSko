import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^T_[A-Z0-9_]+\d{14}\.hdf$/;

/** PNG prekryv jedného radarového snímku ČHMÚ (s cache v pamäti servera). */
export const Route = createFileRoute("/api/public/radar/chmi/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const explicit = FILE_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { listChmiFrames, fetchChmiGrid, renderChmiPng } = await import(
            "@/lib/chmi-radar.server"
          );
          let file = param;
          if (!explicit) {
            const frames = await listChmiFrames(1);
            if (!frames.length) return new Response("žiadny snímok", { status: 502 });
            file = frames[frames.length - 1].file;
          }
          const { value, meta } = await cachedBinary(
            `cz-radar-png:${file}`,
            60 * 60 * 1000,
            async () => {
              const grid = await fetchChmiGrid(file);
              return {
                value: renderChmiPng(grid, 1),
                meta: {
                  time: grid.time,
                  bounds: `${grid.bounds.south},${grid.bounds.west},${grid.bounds.north},${grid.bounds.east}`,
                },
              };
            },
          );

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
