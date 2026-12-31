import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných radarových snímkov SHMÚ (opendata) s krátkou server cache. */
export const Route = createFileRoute("/api/public/radar/shmu/frames")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { radarFramesResponse } = await import("@/lib/radar-frames.server");
        const { listShmuFrames, parseShmuProduct } = await import("@/lib/shmu-radar.server");
        // ?p=zmax (maximum odrazivosti) alebo predvolene CAPPI 2 km
        const product = parseShmuProduct(new URL(request.url).searchParams.get("p"));
        return radarFramesResponse(`shmu-frames:${product}`, 45 * 1000, async () => {
          const frames = await listShmuFrames(8, product);
          // Predohrev najnovšieho snímku: nakresliť a uložiť do úložiska skôr, než oň požiada mapa.
          const last = frames.at(-1);
          if (last) void prewarm(last.file).catch(() => {});
          return frames;
        });
      },
    },
  },
});

async function prewarm(file: string) {
  const store = await import("@/lib/radar-store.server");
  const key = store.radarKey(file);
  if (await store.isStored(key)) return;
  const { cachedBinary } = await import("@/lib/binary-cache.server");
  const { fetchShmuGrid, renderShmuPng } = await import("@/lib/shmu-radar.server");
  const { value } = await cachedBinary(`radar-png:${file}`, 60 * 60 * 1000, async () => {
    const grid = await fetchShmuGrid(file);
    return { value: renderShmuPng(grid, 2), meta: {} };
  });
  await store.storeRadarPng(key, value);
}
