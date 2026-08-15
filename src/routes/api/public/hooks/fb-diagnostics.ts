import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/** Dočasná diagnostika dosahu FB príspevkov (chránené kľúčom plánovača). */
export const Route = createFileRoute("/api/public/hooks/fb-diagnostics")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("fb-diagnostics", request, async () => {
          const { getFacebookCredentials, resolveFacebookPageId, FB_API_VERSION } =
            await import("@/lib/facebook.server");
          const { pageId, pageAccessToken } = getFacebookCredentials();
          if (!pageId || !pageAccessToken) throw new Error("Chýbajú FB credentials");
          const realId = await resolveFacebookPageId(pageAccessToken, pageId);

          const url = new URL(
            `https://graph.facebook.com/${FB_API_VERSION}/${realId}/posts`,
          );
          url.searchParams.set(
            "fields",
            "id,created_time,is_published,is_hidden,is_expired,privacy,admin_creator{name},targeting,message,insights.metric(post_impressions_unique,post_impressions_organic_unique)",
          );
          url.searchParams.set("limit", "6");
          url.searchParams.set("access_token", pageAccessToken);
          const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
          const json = (await res.json()) as Record<string, unknown>;
          return { status: res.status, json };
        });
      },
    },
  },
});