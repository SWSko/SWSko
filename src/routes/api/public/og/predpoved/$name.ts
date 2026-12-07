import { createFileRoute } from "@tanstack/react-router";

/**
 * Náhľad pre zdieľanie predpovede s dátumom.
 *  - /api/public/og/predpoved/<id>.jpg – konkrétna predpoveď (dátum zverejnenia)
 *  - /api/public/og/predpoved/2026-12-07.jpg – zoznam predpovedí (daný deň;
 *    dátum je v adrese, aby siete neukazovali včerajší obrázok z cache)
 */
export const Route = createFileRoute("/api/public/og/predpoved/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const match = params.name.match(/^([0-9a-zA-Z-]{1,64})\.jpg$/);
        if (!match) return new Response("Not found", { status: 404 });
        const key = match[1]!;
        const origin = new URL(request.url).origin;

        let title = "Predpoveď počasia";
        let date = new Date();
        const path = "/predpovede";
        let maxAge = 1800;
        const day = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (day) {
          date = new Date(Date.UTC(+day[1]!, +day[2]! - 1, +day[3]!, 12));
          if (Number.isNaN(date.getTime())) return new Response("Not found", { status: 404 });
          maxAge = 86400;
        } else {
          const { createServerSupabaseClient } = await import("@/lib/supabase-helpers");
          const { data: row } = await createServerSupabaseClient()
            .from("forecasts")
            .select("id, title, published_at")
            .eq("id", key)
            .eq("is_published", true)
            .maybeSingle();
          if (!row) return new Response("Not found", { status: 404 });
          title = row.title || title;
          const { forecastDate } = await import("@/lib/forecast-og.server");
          date = forecastDate(title, new Date(row.published_at));
          maxAge = 3600;
        }

        try {
          const { renderForecastOg } = await import("@/lib/forecast-og.server");
          const jpg = await renderForecastOg(origin, { title, date, path });
          return new Response(jpg as unknown as BodyInit, {
            headers: {
              "content-type": "image/jpeg",
              "cache-control": `public, max-age=${maxAge}`,
            },
          });
        } catch (error) {
          console.error("forecast og render failed", error);
          return Response.redirect(`${origin}/og/predpovede.jpg`, 302);
        }
      },
    },
  },
});
