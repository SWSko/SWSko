import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  AI_ARTICLE_AUTHOR,
  AI_ARTICLE_EVERY_DAYS,
  buildArticlePrompt,
  buildDistrictPrompt,
  composeContent,
  parseArticle,
  parseDistricts,
  periodLabel,
  type AiArticle,
  type DistrictTexts,
} from "@/lib/ai-article";
import type { ArticleInput } from "@/lib/ai-article-data";
import { DEFAULT_ARTICLE_OPTIONS, type ArticleOptions } from "@/lib/ai-article-options";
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

/** Koľko okresov píše AI naraz a koľko takých požiadaviek beží súčasne. */
const DISTRICT_BATCH = 12;
const DISTRICT_PARALLEL = 3;

type Write = (system: string, user: string, effort?: "low" | "medium") => Promise<string>;

/** Texty okresov po skupinách. Nepodarenú skupinu skúsi ešte raz, zvyšok článku nezahodí. */
export async function writeDistricts(
  write: Write,
  article: AiArticle,
  input: ArticleInput,
  options: ArticleOptions,
): Promise<{ texts: DistrictTexts; missing: string[] }> {
  const all = input.districts ?? [];
  const batches = Array.from({ length: Math.ceil(all.length / DISTRICT_BATCH) }, (_, i) =>
    all.slice(i * DISTRICT_BATCH, (i + 1) * DISTRICT_BATCH),
  );
  const found: DistrictTexts = {};
  const worker = async () => {
    for (let batch = batches.shift(); batch; batch = batches.shift()) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const rest = batch.filter((d) => !(d.name in found));
        if (!rest.length) break;
        try {
          const p = buildDistrictPrompt(article, rest, input.days, OROGRAPHY_RULES, options);
          const names = rest.map((d) => d.name);
          Object.assign(
            found,
            parseDistricts(await write(p.system, p.user, "low"), names, input.days),
          );
        } catch (e) {
          console.error("ai article districts", e);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: DISTRICT_PARALLEL }, worker));
  const names = all.map((d) => d.name);
  return {
    texts: Object.fromEntries(names.flatMap((n) => (found[n] ? [[n, found[n]]] : []))),
    missing: names.filter((n) => !found[n]),
  };
}

/** Nechá AI napísať článok a uloží ho ako koncept. Nikdy nezverejňuje. */
export async function createAiArticle(
  admin: Admin,
  input: ArticleInput,
  authorId: string | null,
  options: ArticleOptions = DEFAULT_ARTICLE_OPTIONS,
): Promise<{ slug: string; title: string; missing: string[] }> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Chýba konfigurácia AI.");
  const { streamText } = await import("@/lib/ai-gateway.server");
  const { system, user } = buildArticlePrompt(input, OROGRAPHY_RULES, options);
  const write: Write = (...args) => streamText(apiKey, ...args);
  const article = parseArticle(await write(system, user), input.days, options);
  const { texts, missing } = await writeDistricts(write, article, input, options);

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
      content: composeContent(article, input, options, texts),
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
      return { slug, title, missing };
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
