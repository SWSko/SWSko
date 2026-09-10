import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^\d{4}\/\d{2}\/\d{2}\/OPERA\/COMP\/OPERA@\d{8}T\d{4}@0@DBZH\.tiff$/;

/** Priehľadné 1×1 PNG – fallback, keď zdroj nie je dostupný. */
const BLANK_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** PNG prekryv jedného celoeurópskeho radarového snímku OPERA. */
export const Route = createFileRoute("/api/public/radar/opera/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const mode = url.searchParams.get("p") === "eq" ? "equirect" : "mercator";
        const explicit = FILE_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { listOperaFrames, fetchOperaGrid, renderOperaPng } = await import(
            "@/lib/opera-radar.server"
          );
          let file = param;
          if (!explicit) {
            const frames = await listOperaFrames(1);
            if (!frames.length) throw new Error("žiadny snímok");
            file = frames[frames.length - 1].file;
          }

          const { value, meta } = await cachedBinary(
            `opera-radar-png:${mode}:${file}`,
            60 * 60 * 1000,
            async () => {
              const grid = await fetchOperaGrid(file, 1);
              return { value: renderOperaPng(grid, 1400, mode), meta: { time: grid.time } };
            },
          );

          const etag = `W/"${mode}:${file}"`;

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
            },
          });
        } catch {
          return new Response(BLANK_PNG.slice().buffer as unknown as BodyInit, {
            headers: { "content-type": "image/png", "cache-control": "no-store" },
          });
        }
      },
    },
  },
});
