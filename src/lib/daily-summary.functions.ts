import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const generateDailySummaryFn = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        dayOffset: z.number().int().default(0),
        publishToFacebook: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { generateDailySummary } = await import("./daily-summary.server");
    return generateDailySummary(supabaseAdmin, data.dayOffset, {
      publishToFacebook: data.publishToFacebook,
      origin: process.env["SITE_URL"] ?? "https://swsko.sk",
    });
  });

export const getDailySummaryArticlesFn = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, slug, published_at, fb_post_id, perex")
    .ilike("slug", "suhrn-pocasia-%")
    .order("published_at", { ascending: false })
    .limit(14);
  if (error) throw new Error(error.message);
  return (data ?? []) as {
    id: string;
    title: string;
    slug: string;
    published_at: string | null;
    fb_post_id: string | null;
    perex: string | null;
  }[];
});
