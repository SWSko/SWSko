import { createFileRoute } from "@tanstack/react-router";

const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(\+\d{2}:?\d{2}|Z)?$/;

/** Priehľadný 1×1 PNG – použije sa, keď GeoSphere dočasne neodpovie. */
const BLANK_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);


/** PNG prekryv jedného zrážkového snímku INCA (s cache v pamäti servera). */
export const Route = createFileRoute("/api/public/radar/inca/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const explicit = TIME_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { fetchIncaGrid, renderIncaPng } = await import("@/lib/inca-radar.server");

          const key = explicit ? param : "latest";
          const { value, meta } = await cachedBinary(
            `at-inca-png:${key}`,
            explicit ? 6 * 60 * 60 * 1000 : 10 * 60 * 1000,
            async () => {
              let lastErr: unknown;
              for (let attempt = 0; attempt < 2; attempt++) {
                try {
                  const grid = await fetchIncaGrid(explicit ? param : undefined);
                  return { value: renderIncaPng(grid), meta: { time: grid.time } };
                } catch (err) {
                  lastErr = err;
                }
              }
              throw lastErr;
            },
          );

          const etag = `W/"${key}:${meta.time}"`;
          if (request.headers.get("if-none-match") === etag) {
            return new Response(null, { status: 304, headers: { etag } });
          }

          return new Response(value.slice().buffer as unknown as BodyInit, {
            headers: {
              "content-type": "image/png",
              etag,
              "cache-control": explicit
                ? "public, max-age=21600, immutable"
                : "public, max-age=300, stale-while-revalidate=600",
              "x-radar-time": meta.time,
            },
          });
        } catch (e) {
          console.error("[inca/image] zlyhalo", param, e);
          // Radšej prázdny priehľadný snímok než chyba, ktorá zhodí mapu.
          return new Response(BLANK_PNG.slice().buffer as unknown as BodyInit, {
            status: 200,
            headers: {
              "content-type": "image/png",
              "cache-control": "public, max-age=60",
              "x-radar-error": "1",
            },
          });
        }

      },
    },
  },
});
