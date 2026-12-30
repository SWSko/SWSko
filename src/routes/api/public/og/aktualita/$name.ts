import { createFileRoute } from "@tanstack/react-router";

/**
 * Obrázok zverejnenej aktuality bez vlastného obrázka: /api/public/og/aktualita/<slug>.jpg
 * Text berie z databázy, cez adresu sa vlastný vložiť nedá.
 */
export const Route = createFileRoute("/api/public/og/aktualita/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = /^([a-z0-9-]{1,200})\.jpg$/.exec(params.name)?.[1];
        if (!slug) return new Response("Not found", { status: 404 });
        const { origin } = new URL(request.url);
        try {
          const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
          const { data, error } = await createServerSupabaseClient()
            .from("articles")
            .select(
              "title, perex, content, published_at, created_at, updated_at, category:category_id(name)",
            )
            .eq("slug", slug)
            .eq("status", "published")
            .maybeSingle();
          if (error) throw error;
          if (!data) return new Response("Not found", { status: 404 });
          const { edgeCached } = await import("@/lib/server-cache");
          const base64 = await edgeCached(
            `article-og:1:${slug}:${data.updated_at}`,
            7 * 86_400_000,
            async () => {
              const [{ renderArticleOg }, { articleDescription }] = await Promise.all([
                import("@/lib/article-og.server"),
                import("@/lib/article-image"),
              ]);
              const jpg = await renderArticleOg(origin, {
                title: data.title,
                description: articleDescription(data),
                category: (data.category as { name: string } | null)?.name ?? "",
                date: new Date(data.published_at ?? data.created_at),
              });
              let bin = "";
              for (let i = 0; i < jpg.length; i += 8192)
                bin += String.fromCharCode(...jpg.subarray(i, i + 8192));
              return btoa(bin);
            },
          );
          return new Response(
            Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
            { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" } },
          );
        } catch (error) {
          console.error("article og render failed", error);
          return Response.redirect(`${origin}/og/aktuality.jpg`, 302);
        }
      },
    },
  },
});
