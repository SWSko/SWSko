import { createFileRoute } from "@tanstack/react-router";
import { RELEASE_IMAGE_ITEMS, RELEASE_NOTES } from "@/lib/release-notes";

/**
 * Obrázok aktuality s novinkami: /api/public/og/novinky/2026-12-29.jpg?n=<id>,<id>&more=2
 * Kreslí len novinky z RELEASE_NOTES, vlastný text sa cez adresu vložiť nedá.
 */
export const Route = createFileRoute("/api/public/og/novinky/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const day = /^(\d{4}-\d{2}-\d{2})\.jpg$/.exec(params.name)?.[1];
        const date = new Date(`${day}T12:00:00Z`);
        const { origin, searchParams } = new URL(request.url);
        const ids = (searchParams.get("n") ?? "").split(",");
        const notes = RELEASE_NOTES.filter((n) => ids.includes(n.id))
          .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
          .slice(0, RELEASE_IMAGE_ITEMS);
        if (!day || Number.isNaN(date.getTime()) || !notes.length)
          return new Response("Not found", { status: 404 });
        const more = Math.min(99, Math.max(0, Math.floor(Number(searchParams.get("more")) || 0)));
        try {
          const { edgeCached } = await import("@/lib/server-cache");
          const key = `release-og:1:${day}:${notes.map((n) => n.id).join(",")}:${more}`;
          const base64 = await edgeCached(key, 7 * 86_400_000, async () => {
            const { renderReleaseOg } = await import("@/lib/release-og.server");
            const jpg = await renderReleaseOg(origin, { date, notes, more });
            let bin = "";
            for (let i = 0; i < jpg.length; i += 8192)
              bin += String.fromCharCode(...jpg.subarray(i, i + 8192));
            return btoa(bin);
          });
          return new Response(
            Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
            {
              headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800" },
            },
          );
        } catch (error) {
          console.error("release og render failed", error);
          return Response.redirect(`${origin}/og/aktuality.jpg`, 302);
        }
      },
    },
  },
});
