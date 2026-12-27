import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  AI_ARTICLE_AUTHOR,
  AI_ARTICLE_EVERY_DAYS,
  buildArticlePrompt,
  composeContent,
  parseArticle,
  periodLabel,
} from "@/lib/ai-article";
import type { ArticleInput } from "@/lib/ai-article-data";
import { bratislavaDay } from "@/lib/forecast-eval";
import { OROGRAPHY_RULES } from "@/lib/sk-forecast-regions";
import { slugify } from "@/lib/supabase-helpers";

type Admin = SupabaseClient<Database>;
const LAST_KEY = "ai-article:last";

/** Uplynuli od posledného AI článku (ručného aj automatického) aspoň tri dni? */
export async function aiArticleDue(admin: Admin, now = new Date()): Promise<boolean> {
  const { data, error } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", LAST_KEY)
    .maybeSingle();
  // pri chybe databázy radšej nič: každý článok stojí kredity
  if (error) throw error;
  const at = (data?.value as { at?: string } | null)?.at;
  return !at || bratislavaDay(new Date(at)) <= bratislavaDay(now, -AI_ARTICLE_EVERY_DAYS);
}

/** Nechá AI napísať článok a uloží ho ako koncept. Nikdy nezverejňuje. */
export async function createAiArticle(
  admin: Admin,
  input: ArticleInput,
  authorId: string | null,
): Promise<{ slug: string; title: string }> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Chýba konfigurácia AI.");
  const { streamText } = await import("@/lib/ai-gateway.server");
  const { system, user } = buildArticlePrompt(input, OROGRAPHY_RULES);
  const article = parseArticle(await streamText(apiKey, system, user), input.days);

  const title = `${article.title} (${periodLabel(input.days)})`;
  const { data: category } = await admin
    .from("categories")
    .select("id")
    .ilike("name", "vyhliadka")
    .limit(1)
    .maybeSingle();
  const base = slugify(`${article.title.slice(0, 70)} ${input.days[0]}`);
  for (const slug of [base, `${base}-${crypto.randomUUID().slice(0, 6)}`]) {
    const { error } = await admin.from("articles").insert({
      title,
      slug,
      perex: article.perex,
      content: composeContent(article, input),
      category_id: category?.id ?? null,
      author_id: authorId,
      author_name: AI_ARTICLE_AUTHOR,
      status: "draft",
      published_at: null,
    });
    if (!error) {
      const at = new Date().toISOString();
      const { error: lastError } = await admin
        .from("site_settings")
        .upsert({ key: LAST_KEY, value: { at }, updated_at: at });
      if (lastError) console.error("ai article last", lastError.message);
      return { slug, title };
    }
    // 23505 = obsadená adresa → skúsime ju s príponou
    if (error.code !== "23505") throw new Error(`Koncept sa nepodarilo uložiť: ${error.message}`);
  }
  throw new Error("Koncept sa nepodarilo uložiť.");
}

/**
 * Odpoveď pre dlhú úlohu: kým AI píše, posiela medzery, aby spojenie nevypršalo.
 * JSON s medzerami na začiatku je stále platný JSON.
 */
export function keepAliveJson(work: () => Promise<object>, everyMs = 10_000): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          // klient odišiel; koncept sa aj tak uloží
        }
      };
      send(" ");
      const timer = setInterval(() => send(" "), everyMs);
      let out: object;
      try {
        out = await work();
      } catch (e) {
        console.error("ai article", e);
        out = {
          ok: false,
          error: e instanceof Error ? e.message : "Článok sa nepodarilo vytvoriť.",
        };
      }
      clearInterval(timer);
      send(JSON.stringify(out));
      try {
        controller.close();
      } catch {
        // už zatvorené
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
