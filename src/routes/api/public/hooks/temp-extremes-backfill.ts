import { createFileRoute } from "@tanstack/react-router";

/** Postupné dopĺňanie denných teplotných extrémov za minulé dni z archívu SHMÚ. */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-backfill")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { backfillDailyExtremes } = await import("@/lib/temp-extremes-backfill.server");
          const result = await backfillDailyExtremes(supabaseAdmin);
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