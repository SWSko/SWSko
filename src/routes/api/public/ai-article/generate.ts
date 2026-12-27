import { createFileRoute } from "@tanstack/react-router";
import { uploadAuthorized } from "@/lib/upload-token.server";
import { runJobLogged } from "@/lib/job-runs.server";

/**
 * Automatický AI článok raz za tri dni. Spúšťa ho GitHub Actions (ai-article.yml),
 * lebo server Open-Meteo často odmieta kódom 429. Token ALADIN_UPLOAD_TOKEN.
 *
 *   GET            → { due, url }  (url = dáta Open-Meteo pre Priemer SWS)
 *   POST { data }  → vytvorí koncept a upozorní adminov; ak článok ešte netreba, nič nespraví
 */
const deny = () => Response.json({ error: "unauthorized" }, { status: 401 });

export const Route = createFileRoute("/api/public/ai-article/generate")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { aiArticleDue } = await import("@/lib/ai-article.server");
        const { articleOpenMeteoUrl } = await import("@/lib/ai-article-data");
        return Response.json({
          due: await aiArticleDue(supabaseAdmin),
          url: articleOpenMeteoUrl(new Date()),
        });
      },
      POST: async ({ request }) => {
        if (!uploadAuthorized(request)) return deny();
        const text = await request.text();
        if (!text || text.length > 1_000_000)
          return Response.json({ error: "bad size" }, { status: 400 });
        let body: { data?: unknown };
        try {
          body = JSON.parse(text) as typeof body;
        } catch {
          return Response.json({ error: "bad json" }, { status: 400 });
        }
        const { aiArticleDue, createAiArticle, keepAliveJson } =
          await import("@/lib/ai-article.server");
        return keepAliveJson(async () => {
          const outcome = await runJobLogged("ai-article", async () => {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            if (!(await aiArticleDue(supabaseAdmin))) return { quiet: true, reason: "not-due" };
            const { collectArticleInput } = await import("@/lib/ai-article-data");
            const input = await collectArticleInput(new Date(), body.data);
            const article = await createAiArticle(supabaseAdmin, input, null);
            try {
              const { pushToStaff } = await import("@/lib/staff-push.server");
              await pushToStaff(
                supabaseAdmin,
                {
                  title: "Nový koncept článku na kontrolu",
                  body: article.title,
                  url: `/admin/articles/${article.slug}`,
                },
                { urgency: "normal", ttl: 12 * 3600 },
              );
            } catch (e) {
              console.error("ai article alert failed", e);
            }
            return { slug: article.slug };
          });
          return outcome.ok ? { ok: true, ...outcome.result } : { ok: false, error: outcome.error };
        });
      },
    },
  },
});
