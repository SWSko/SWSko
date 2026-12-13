import { createFileRoute } from "@tanstack/react-router";
import { uploadAuthorized } from "@/lib/upload-token.server";
import { runJobLogged } from "@/lib/job-runs.server";
import { bratislavaDay } from "@/lib/forecast-eval";

/**
 * Predpovede modelov Open-Meteo pre vyhodnotenie, stiahnuté z GitHub Actions
 * (server Open-Meteo často odmieta kódom 429). Token ALADIN_UPLOAD_TOKEN.
 *
 *   GET  ?force=1        → { target, url } alebo { target: null } mimo 23. hodiny
 *   POST { target, data } → uloží odpoveď Open-Meteo pre `target`
 */
const deny = () => Response.json({ error: "unauthorized" }, { status: 401 });

export const Route = createFileRoute("/api/public/forecast-eval/upload")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const force = new URL(request.url).searchParams.get("force") === "1";
        const { snapshotTarget, openMeteoUrl } = await import("@/lib/forecast-eval.server");
        const target = snapshotTarget(new Date(), force);
        return Response.json(target ? { target, url: openMeteoUrl(target) } : { target: null });
      },
      POST: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const text = await request.text();
        if (!text || text.length > 2_000_000)
          return Response.json({ error: "bad size" }, { status: 400 });
        let body: { target?: unknown; data?: unknown };
        try {
          body = JSON.parse(text) as typeof body;
        } catch {
          return Response.json({ error: "bad json" }, { status: 400 });
        }
        const now = new Date();
        const target = body.target;
        // len dnešok/zajtrajšok – staršie dni by už neboli predpoveďou
        if (
          typeof target !== "string" ||
          ![bratislavaDay(now, 0), bratislavaDay(now, 1)].includes(target)
        )
          return Response.json({ error: "bad target" }, { status: 400 });
        const outcome = await runJobLogged("forecast-snapshot-openmeteo", async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { storeOpenMeteo } = await import("@/lib/forecast-eval.server");
          return storeOpenMeteo(supabaseAdmin, target, body.data);
        });
        if (!outcome.ok) return Response.json({ ok: false, error: outcome.error }, { status: 500 });
        return Response.json({ ok: true, ...outcome.result });
      },
    },
  },
});
