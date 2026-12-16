import { createFileRoute } from "@tanstack/react-router";
import { uploadAuthorized } from "@/lib/upload-token.server";
import { runJobLogged } from "@/lib/job-runs.server";
import { bratislavaDay } from "@/lib/forecast-eval";

/**
 * Predpovede modelov Open-Meteo pre vyhodnotenie, stiahnuté z GitHub Actions
 * (server Open-Meteo často odmieta kódom 429). Token ALADIN_UPLOAD_TOKEN.
 *
 *   GET  ?force=1&target=YYYY-MM-DD → { target, url, backfill: [{ target, url }] };
 *        target = null mimo 23. hodiny alebo keď je predpoveď už uložená
 *   POST { target, data }                 → uloží odpoveď Open-Meteo pre `target`
 *   POST { target, data, kind: "previous" } → doplní minulý deň z Open-Meteo Previous Runs
 */
const deny = () => Response.json({ error: "unauthorized" }, { status: 401 });

export const Route = createFileRoute("/api/public/forecast-eval/upload")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const params = new URL(request.url).searchParams;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { openMeteoPlan } = await import("@/lib/forecast-eval.server");
        return Response.json(
          await openMeteoPlan(supabaseAdmin, {
            force: params.get("force") === "1",
            target: params.get("target"),
          }),
        );
      },
      POST: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const text = await request.text();
        if (!text || text.length > 2_000_000)
          return Response.json({ error: "bad size" }, { status: 400 });
        let body: { target?: unknown; data?: unknown; kind?: unknown };
        try {
          body = JSON.parse(text) as typeof body;
        } catch {
          return Response.json({ error: "bad json" }, { status: 400 });
        }
        const now = new Date();
        const target = body.target;
        const previous = body.kind === "previous";
        // predpoveď: len dnešok/zajtrajšok; Previous Runs: len posledných 7 dní
        const allowed = previous
          ? Array.from({ length: 7 }, (_, i) => bratislavaDay(now, -1 - i))
          : [bratislavaDay(now, 0), bratislavaDay(now, 1)];
        if (typeof target !== "string" || !allowed.includes(target))
          return Response.json({ error: "bad target" }, { status: 400 });
        const outcome = await runJobLogged("forecast-snapshot-openmeteo", async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { storeOpenMeteo, storePreviousRuns } = await import("@/lib/forecast-eval.server");
          return previous
            ? storePreviousRuns(supabaseAdmin, target, body.data)
            : storeOpenMeteo(supabaseAdmin, target, body.data);
        });
        if (!outcome.ok) return Response.json({ ok: false, error: outcome.error }, { status: 500 });
        return Response.json({ ok: true, ...outcome.result });
      },
    },
  },
});
