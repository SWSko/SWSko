import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^\d{8}\/T_[A-Z0-9_]+\d{14}\.hdf$/;

/** PNG prekryv jedného radarového snímku SHMÚ. */
export const Route = createFileRoute("/api/public/radar/shmu/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        try {
          const { listShmuFrames, fetchShmuGrid, renderShmuPng } = await import(
            "@/lib/shmu-radar.server"
          );
          let file = param;
          if (!FILE_RE.test(file)) {
            const frames = await listShmuFrames(1);
            if (!frames.length) return new Response("žiadny snímok", { status: 502 });
            file = frames[frames.length - 1].file;
          }
          const grid = await fetchShmuGrid(file);
          const png = renderShmuPng(grid, 2);
          return new Response(png as unknown as BodyInit, {
            headers: {
              "content-type": "image/png",
              "cache-control": "public, max-age=240",
              "x-radar-time": grid.time,
              "x-radar-bounds": `${grid.bounds.south},${grid.bounds.west},${grid.bounds.north},${grid.bounds.east}`,
            },
          });
        } catch (e) {
          return new Response(e instanceof Error ? e.message : "chyba", { status: 502 });
        }
      },
    },
  },
});
