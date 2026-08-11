import { createFileRoute } from "@tanstack/react-router";

/** Pravidelná kontrola vysokých teplôt a automatické hlásenia do mapy. */
export const Route = createFileRoute("/api/public/hooks/heat-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectHeat } = await import("@/lib/heat.server");
          const result = await detectHeat(supabaseAdmin, new URL(request.url).origin);
          return Response.json({ ok: true, ...result });
        } catch (error) {
          return Response.json(
            { ok: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 },
          );
        }
      },
    },
  },
});