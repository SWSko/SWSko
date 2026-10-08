import { createFileRoute } from "@tanstack/react-router";

const SOURCES: Record<string, string> = {
  sat: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile",
  base: "https://tile.openstreetmap.org",
  ref: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile",
};

/** Priehľadné 1×1 PNG – fallback pri nedostupnej dlaždici. */
const BLANK_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

/** Proxy mapových dlaždíc – umožňuje kresliť podklad do exportnej grafiky bez CORS problémov. */
export const Route = createFileRoute("/api/public/tiles/basemap")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const layer = url.searchParams.get("l") ?? "base";
        if (!(layer in SOURCES)) return new Response("Invalid layer", { status: 400 });
        const z = Number(url.searchParams.get("z"));
        const x = Number(url.searchParams.get("x"));
        const y = Number(url.searchParams.get("y"));
        const valid =
          Number.isInteger(z) &&
          z >= 0 &&
          z <= 19 &&
          Number.isInteger(x) &&
          Number.isInteger(y) &&
          x >= 0 &&
          y >= 0 &&
          x < 2 ** z &&
          y < 2 ** z;
        if (!valid) {
          return new Response(BLANK_PNG.slice().buffer as unknown as BodyInit, {
            headers: { "content-type": "image/png", "cache-control": "no-store" },
          });
        }
        try {
          const tileUrl =
            layer !== "base"
              ? `${SOURCES[layer]}/${z}/${y}/${x}`
              : `${SOURCES.base}/${z}/${x}/${y}.png`;
          const res = await fetch(tileUrl, {
            headers: {
              accept: "image/png,image/*",
              "user-agent": "SevereWeatherSlovakia/1.0 (contact: swsko.sk)",
            },
          });
          if (!res.ok) throw new Error(String(res.status));
          const buf = await res.arrayBuffer();
          return new Response(buf, {
            headers: {
              "content-type": res.headers.get("content-type") ?? "image/png",
              "cache-control": "public, max-age=604800, immutable",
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
