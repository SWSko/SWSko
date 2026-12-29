import { createFileRoute } from "@tanstack/react-router";
import { runJob, runJobLogged } from "@/lib/job-runs.server";

/**
 * Pravidelný prepočet denných teplotných extrémov zo SHMÚ archívu.
 * Ak v noci vypadlo spustenie station-extremes-backfill, včerajšok dopočíta odtiaľto.
 */
export const Route = createFileRoute("/api/public/hooks/temp-extremes-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("temp-extremes-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { updateDailyExtremes } = await import("@/lib/temp-extremes.server");
          const result = await updateDailyExtremes(supabaseAdmin);
          const { missedExtremesDay, updateStationDailyExtremes } =
            await import("@/lib/station-extremes.server");
          const { bratislavaHour } = await import("@/lib/forecast-eval");
          const missed = await missedExtremesDay(supabaseAdmin, bratislavaHour(new Date()));
          if (!missed) return result;
          const catchUp = await runJobLogged("station-extremes-backfill", async () => {
            const done = await updateStationDailyExtremes(supabaseAdmin, missed);
            return { ...done, quiet: done.stations === 0 };
          });
          return { ...result, catchUp };
        });
      },
    },
  },
});
