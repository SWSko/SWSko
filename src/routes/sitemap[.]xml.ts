import { createFileRoute } from "@tanstack/react-router";
import { OKRES_SLUGS } from "@/lib/okres-slug";
import { KIDS_TOPIC_SLUGS } from "@/lib/og-image";
import { SEO_ORIGIN } from "@/lib/seo-origin";

const STATIC_PATHS = [
  "/",
  "/pocasie",
  "/predpovede",
  "/radar",
  "/radar-europa",
  "/druzica",
  "/vyskove-mapy",
  "/model-aladin",
  "/bleskova-bilancia",
  "/zemetrasenia",
  "/odchylky",
  "/uspesnost",
  "/pribehy",
  "/archiv",
  "/rocne-statistiky",
  "/cz/radar",
  "/at/radar",
  "/pl/radar",
  "/hu/radar",

  "/blesky",
  "/zrazky",
  "/zrazky/analyza-24h",
  "/vietor",
  "/tlak",
  "/hlasenia",
  "/aktuality",
  "/encyklopedia",
  "/diskusia",
  "/navod",
  "/deti",
  ...KIDS_TOPIC_SLUGS.flatMap((t) => [`/deti/${t}`, `/deti/${t}/kviz`]),
  "/deti/kviz",
  "/deti/trieda",
  "/deti/pre-ucitelky",
  "/kontakt",
  "/podmienky",
  "/gdpr",
  "/cookies",
  "/predpoved-okresy",
  ...OKRES_SLUGS.map((o) => `/pocasie/${o.slug}`),
  "/cz/pocasie",
  "/cz/blesky",
  "/cz/hlasenia",
  "/cz/predpoved-okresy",
  "/at/pocasie",
  "/at/blesky",
  "/at/hlasenia",
  "/at/predpoved-okresy",
  "/pl/pocasie",
  "/pl/blesky",
  "/pl/hlasenia",
  "/pl/zrazky",
  "/pl/vietor",
  "/pl/predpoved-okresy",
  "/hu/pocasie",
  "/hu/blesky",
  "/hu/hlasenia",
  "/hu/zrazky",
  "/hu/vietor",
  "/hu/predpoved-okresy",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const origin = SEO_ORIGIN;
        const urls: Array<{ loc: string; lastmod?: string }> = STATIC_PATHS.map((p) => ({
          loc: `${origin}${p}`,
        }));

        try {
          const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
          const supabase = createServerSupabaseClient();
          const [articles, entries, forecasts] = await Promise.all([
            supabase
              .from("articles")
              .select("slug, updated_at")
              .eq("status", "published")
              .limit(1000),
            supabase
              .from("encyclopedia_entries")
              .select("slug, updated_at")
              .eq("status", "published")
              .limit(1000),
            // jednotlivé predpovede (napr. „Predpoveď na utorok 15. 12.“)
            supabase
              .from("forecasts")
              .select("id, published_at")
              .eq("is_published", true)
              .order("published_at", { ascending: false })
              .limit(1000),
          ]);
          for (const a of articles.data ?? [])
            urls.push({
              loc: `${origin}/aktuality/${a.slug as string}`,
              lastmod: (a.updated_at as string | null) ?? undefined,
            });
          for (const f of forecasts.data ?? [])
            urls.push({
              loc: `${origin}/predpovede/${f.id as string}`,
              lastmod: (f.published_at as string | null) ?? undefined,
            });
          for (const e of entries.data ?? [])
            urls.push({
              loc: `${origin}/encyklopedia/${e.slug as string}`,
              lastmod: (e.updated_at as string | null) ?? undefined,
            });
          const { listStories } = await import("@/lib/weather-stories.functions");
          for (const s of await listStories()) urls.push({ loc: `${origin}/pribehy/${s.slug}` });
        } catch {
          // sitemap zostane aspoň so statickými stránkami
        }

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map(
            (u) =>
              `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}</url>`,
          )
          .join("\n")}\n</urlset>\n`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=600, s-maxage=3600",
          },
        });
      },
    },
  },
});
