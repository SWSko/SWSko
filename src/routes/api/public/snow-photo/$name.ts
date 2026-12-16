import { createFileRoute } from "@tanstack/react-router";

// Verejné zobrazenie fotiek zo snehových hlásení; len názvy, ktoré vytvára uploadSnowPhoto.
export const Route = createFileRoute("/api/public/snow-photo/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f-]{36}\.jpg$/.test(params.name))
          return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("snow-photos")
          .download(params.name);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "content-type": "image/jpeg",
            "cache-control": "public, max-age=86400, immutable",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});
