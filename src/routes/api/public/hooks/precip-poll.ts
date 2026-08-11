import { createFileRoute } from "@tanstack/react-router";

/** Pravidelná kontrola radarových zrážok a automatické hlásenia „Dážď“. */
export const Route = createFileRoute("/api/public/hooks/precip-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { detectPrecip } = await import("@/lib/precip.server");
          const result = await detectPrecip(supabaseAdmin, new URL(request.url).origin);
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
