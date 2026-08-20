import { createFileRoute } from "@tanstack/react-router";

/** Dočasný náhľad grafiky (bez odoslania). */
export const Route = createFileRoute("/api/public/hooks/frame-test")({
  server: {
    handlers: {
      GET: async () => {
        const { renderHourlyPreview } = await import("@/lib/hourly-facebook.server");
        const res = await renderHourlyPreview(process.env["SITE_URL"] ?? "https://swsko.sk");
        const idx = Math.min(1, res.photos.length - 1);
        return new Response(res.photos[idx]!.png as unknown as BodyInit, {
          headers: { "Content-Type": "image/png" },
        });
      },
    },
  },
});
