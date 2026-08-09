import { createFileRoute } from "@tanstack/react-router";

/**
 * Pravidelné čítanie nárazov vetra zo SHMÚ. Ukladá merania nad prahom a
 * spúšťa automatické hlásenia, flash news a push upozornenia.
 */
export const Route = createFileRoute("/api/public/hooks/wind-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectWind } = await import("@/lib/wind.server");
          const result = await detectWind(supabaseAdmin, new URL(request.url).origin);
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
