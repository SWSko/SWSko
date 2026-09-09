import { createFileRoute } from "@tanstack/react-router";

const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d{3})?Z$/;

/** Priehľadný 1×1 PNG – ak zlyhajú všetky zdroje naraz. */
const BLANK_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** Hlavičky HTTP zvládnu len ASCII, preto z názvov zdrojov odstránime diakritiku. */
function ascii(value: string | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "");
}

/** PNG prekryv jednej snímky mozaiky strednej Európy. */
export const Route = createFileRoute("/api/public/radar/euro/image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const param = url.searchParams.get("f") ?? "";
        const explicit = TIME_RE.test(param);
        try {
          const { cachedBinary } = await import("@/lib/binary-cache.server");
          const { renderEuroComposite } = await import("@/lib/euro-radar.server");

          const key = explicit ? param : "latest";
          const { value, meta } = await cachedBinary(
            `euro-radar-png:${key}`,
            explicit ? 6 * 60 * 60 * 1000 : 5 * 60 * 1000,
            async () => {
              const out = await renderEuroComposite(explicit ? param : undefined);
              return {
                value: out.png,
                meta: {
                  time: out.time,
                  sources: out.sources.join(", "),
                  missing: out.missing.join(", "),
                },
              };
            },
          );

          const etag = `W/"${key}:${meta["time"]}"`;
          if (request.headers.get("if-none-match") === etag) {
            return new Response(null, { status: 304, headers: { etag } });
          }

          return new Response(value.slice().buffer as unknown as BodyInit, {
            headers: {
              "content-type": "image/png",
              etag,
              "cache-control": explicit
                ? "public, max-age=21600, immutable"
                : "public, max-age=180, stale-while-revalidate=600",
              "x-radar-time": meta["time"] ?? "",
              "x-radar-sources": ascii(meta["sources"]),
              "x-radar-missing": ascii(meta["missing"]),
            },
          });
        } catch (e) {
          console.error("[euro/image] zlyhalo", param, e);
          return new Response(BLANK_PNG.slice().buffer as unknown as BodyInit, {
            status: 200,
            headers: { "content-type": "image/png", "cache-control": "public, max-age=60", "x-radar-error": "1" },
          });
        }
      },
    },
  },
});
