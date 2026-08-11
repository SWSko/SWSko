import { createFileRoute } from "@tanstack/react-router";

/** Denný prepočet rekordov staníc + čistenie starej histórie meraní. */
export const Route = createFileRoute("/api/public/hooks/station-records-rebuild")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { rebuildStationRecords } = await import("@/lib/station-records.server");
          const result = await rebuildStationRecords(supabaseAdmin);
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