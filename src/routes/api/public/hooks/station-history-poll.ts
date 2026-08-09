import { createFileRoute } from "@tanstack/react-router";

/** Pravidelné ukladanie aktuálnych meraní staníc do histórie (grafy za 24 h). */
export const Route = createFileRoute("/api/public/hooks/station-history-poll")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { snapshotStations } = await import("@/lib/station-history.server");
          const result = await snapshotStations(supabaseAdmin);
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
