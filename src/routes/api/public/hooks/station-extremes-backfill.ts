import { createFileRoute } from "@tanstack/react-router";

/** Dopĺňanie denných teplotných extrémov jednotlivých staníc z archívu SHMÚ. */
export const Route = createFileRoute("/api/public/hooks/station-extremes-backfill")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          let day: string | null = null;
          try {
            const body = (await request.json()) as { day?: string };
            if (typeof body?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.day)) {
              day = body.day;
            }
          } catch {
            // bez tela — bežný backfill
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { backfillStationDailyExtremes, updateStationDailyExtremes } = await import(
            "@/lib/station-extremes.server"
          );
          const result = day
            ? await updateStationDailyExtremes(supabaseAdmin, day)
            : await backfillStationDailyExtremes(supabaseAdmin);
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
