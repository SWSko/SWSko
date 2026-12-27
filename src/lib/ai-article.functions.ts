import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { articleInputSchema } from "@/lib/ai-article";
import { articleOptionsSchema } from "@/lib/ai-article-options";
import { isStaff } from "@/lib/staff-check";

export type AiArticleResult =
  { ok: true; slug: string; missing: string[] } | { ok: false; error: string };

/** Vytvorí koncept AI článku z podkladov, ktoré pripravil prehliadač admina. */
export const generateAiArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({ input: articleInputSchema, options: articleOptionsSchema })
      .refine((v) => v.input.days.length === v.options.days, "Podklady nesedia s voľbami.")
      .parse(input),
  )
  .handler(async ({ context, data }): Promise<Response> => {
    const allowed = await isStaff(context);
    const { createAiArticle, keepAliveJson } = await import("@/lib/ai-article.server");
    return keepAliveJson(async (): Promise<AiArticleResult> => {
      if (!allowed) return { ok: false, error: "Nemáš oprávnenie." };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { slug, missing } = await createAiArticle(
        supabaseAdmin,
        data.input,
        context.userId,
        data.options,
      );
      return { ok: true, slug, missing };
    });
  });
