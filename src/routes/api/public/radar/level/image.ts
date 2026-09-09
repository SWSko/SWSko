import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^(\d{8}\/)?T_[A-Z0-9_]+\d{14}\.hdf$/;
const EMPTY_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** PNG prekryv výškového radarového produktu (etop / CAPPI 2 km / zmax). */
export const Route = createFileRoute("/api/public/radar/level/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const country = url.searchParams.get("c") === "CZ" ? "CZ" : "SK";
        const p = url.searchParams.get("p");
        const product = p === "etop" || p === "cappi" || p === "zmax" ? p : "etop";
        const param = url.searchParams.get("f") ?? "";
        const explicit = FILE_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { listLevelFrames, fetchLevelGrid, renderLevelPng } = await import(
            "@/lib/radar-levels.server"
          );
          let file = param;
          if (!explicit) {
            const frames = await listLevelFrames(country, product, 1);
            if (!frames.length) throw new Error("žiadny snímok");
            file = frames[frames.length - 1].file;
          }
          const { value, meta } = await cachedBinary(
            `level-png:${country}:${product}:${file}`,
            60 * 60 * 1000,
            async () => {
              const grid = await fetchLevelGrid(country, product, file);
              return {
                value: renderLevelPng(grid, 2),
                meta: {
                  time: grid.time,
                  bounds: `${grid.bounds.south},${grid.bounds.west},${grid.bounds.north},${grid.bounds.east}`,
                },
              };
            },
          );

          const etag = `W/"${country}-${product}-${file}"`;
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
        } catch {
          // radšej priehľadný pixel než chyba, mapa tak nespadne
          return new Response(EMPTY_PNG.slice().buffer as unknown as BodyInit, {
            headers: { "content-type": "image/png", "cache-control": "no-store" },
          });
        }
      },
    },
  },
});
