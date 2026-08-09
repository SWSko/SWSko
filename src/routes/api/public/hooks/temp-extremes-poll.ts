import { createFileRoute } from "@tanstack/react-router";

/** Pravidelný prepočet denných teplotných extrémov zo SHMÚ archívu. */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-poll")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { updateDailyExtremes } = await import("@/lib/temp-extremes.server");
          const result = await updateDailyExtremes(supabaseAdmin);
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
