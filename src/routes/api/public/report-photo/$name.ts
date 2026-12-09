import { createFileRoute } from "@tanstack/react-router";

// Verejné zobrazenie fotiek z hlásení; len názvy, ktoré vytvára uploadReportPhoto.
export const Route = createFileRoute("/api/public/report-photo/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f-]{36}\.jpg$/.test(params.name))
          return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("snow-photos")
          .download(`report/${params.name}`);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "content-type": "image/jpeg",
            // fotka žije 24 h – dlhšie ju necháme len v prehliadači
            "cache-control": "public, max-age=3600",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});
