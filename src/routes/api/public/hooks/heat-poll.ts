import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/**
 * Pravidelná kontrola teplotných extrémov: horúčava ide ako hlásenie do mapy,
 * mráz len ako push používateľom so zapnutým upozornením (do mapy sa nepridáva).
 * Ráno po siedmej odtiaľto odchádza aj súhrn pre domovský okres (morning-push).
 * O 6:00 zverejní aktualitu s novinkami na webe (release-notes).
 * Stráži, či sa dáta a úlohy obnovujú (data-health), a pri výpadku upozorní tím.
 * Popritom predlžuje hlásenia hmly a poľadovice, ak ich stanica SHMÚ stále meria.
 */
export const Route = createFileRoute("/api/public/hooks/heat-poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("heat-poll", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const origin = new URL(request.url).origin;
          const { detectHeat } = await import("@/lib/heat.server");
          const { detectFrostPush } = await import("@/lib/frost-push.server");
          const { detectQuakePush } = await import("@/lib/quake-push.server");
          const { extendReportsFromStations } = await import("@/lib/report-extend.server");
          const { detectIceRisk } = await import("@/lib/ice-risk.server");
          const { sendMorningDigest } = await import("@/lib/morning-push.server");
          const { announceReleaseNotes } = await import("@/lib/release-notes.server");
          const { checkDataHealth } = await import("@/lib/data-health.server");
          const [heat, frostPush, quakePush, reportExtend, morning, iceRisk, novinky, dataHealth] =
            await Promise.all([
              detectHeat(supabaseAdmin, origin),
              detectFrostPush(supabaseAdmin, origin),
              // výpadok katalógu EMSC nesmie zhodiť horúčavu a mráz
              detectQuakePush(supabaseAdmin, origin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
              // predĺženie hmly a poľadovice podľa staníc; chyba nesmie zhodiť zvyšok
              extendReportsFromStations(supabaseAdmin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
              sendMorningDigest(supabaseAdmin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
              // mrholenie nahlásené skôr, než začalo mrznúť
              detectIceRisk(supabaseAdmin, origin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
              announceReleaseNotes(supabaseAdmin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
              // upozorní tím, keď sa prestanú obnovovať merania, rekordy alebo úlohy
              checkDataHealth(supabaseAdmin).catch((e: unknown) => ({
                error: e instanceof Error ? e.message : String(e),
              })),
            ]);
          return {
            heat,
            frostPush,
            quakePush,
            reportExtend,
            morning,
            iceRisk,
            novinky,
            dataHealth,
          };
        });
      },
    },
  },
});
