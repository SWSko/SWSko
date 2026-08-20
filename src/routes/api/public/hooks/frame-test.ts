import { createFileRoute } from "@tanstack/react-router";

/** Dočasný náhľad serverovej grafiky (bude odstránený). */
export const Route = createFileRoute("/api/public/hooks/frame-test")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const { renderRadarMapPng } = await import("@/lib/radar-image.server");
        const { renderSocialFramePng } = await import("@/lib/social-frame.server");
        const map = await renderRadarMapPng(origin, { radar: true });
        const png = await renderSocialFramePng(origin, {
          title: "Radar zrážok",
          subtitle: "20. 8. 2026 · snímka o 21:00",
          mapPng: map.png,
          legend: [
            { color: "#3884ff", label: "slabý dážď" },
            { color: "#22c55e", label: "dážď" },
            { color: "#facc15", label: "silný dážď" },
            { color: "#f97316", label: "prehánky / búrka" },
          ],
          accent: "#38bdf8",
        });
        return new Response(png as unknown as BodyInit, {
          headers: { "content-type": "image/png" },
        });
      },
    },
  },
});
