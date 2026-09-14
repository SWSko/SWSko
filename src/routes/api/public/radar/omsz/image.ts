import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^radar_composite-refl2D-\d{8}_\d{4}\.nc\.zip$/;

/** Priehľadný 1×1 PNG – keď HungaroMet dočasne neodpovie. */
const BLANK_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** PNG prekryv jedného radarového snímku HungaroMet. */
export const Route = createFileRoute("/api/public/radar/omsz/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const explicit = FILE_RE.test(param);
        const mode = url.searchParams.get("p") === "eq" ? "equirect" : "mercator";
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { fetchOmszGrid, renderOmszPng } = await import("@/lib/omsz-radar.server");

          const key = `${explicit ? param : "latest"}:${mode}`;
          const { value, meta } = await cachedBinary(
            `hu-omsz-png:${key}`,
            explicit ? 6 * 60 * 60 * 1000 : 4 * 60 * 1000,
            async () => {
              let lastErr: unknown;
              for (let attempt = 0; attempt < 2; attempt++) {
                try {
                  const grid = await fetchOmszGrid(explicit ? param : undefined);
                  return {
                    value: renderOmszPng(grid, 1200, mode as "mercator" | "equirect"),
                    meta: { time: grid.time },
                  };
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
                : "public, max-age=240, stale-while-revalidate=600",
              "x-radar-time": meta.time,
            },
          });
        } catch (e) {
          console.error("[omsz/image] zlyhalo", param, e);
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
