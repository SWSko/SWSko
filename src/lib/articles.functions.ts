import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { articleImage } from "./article-image";
import { assertStaff } from "./staff-check";
import { createServerSupabaseClient, slugify } from "./supabase-helpers";

const slugField = z
  .string()
  .min(1, "Slug je povinný")
  .transform((v) => slugify(v))
  .refine((v) => v.length > 0, "Slug je neplatný");

const publishedAtField = z
  .preprocess((v) => {
    if (v === "" || v === null || v === undefined) return null;
    const d = new Date(v as string);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }, z.string().nullable())
  .optional();

export type ArticleListItem = z.infer<typeof articleListItemSchema>;
export type ArticleDetail = z.infer<typeof articleDetailSchema>;

const articleListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  perex: z.string().nullable(),
  image_url: z.string().nullable(),
  status: z.string(),
  published_at: z.string().nullable(),
  created_at: z.string(),
  author_name: z.string().nullable().optional(),
  category: z
    .object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
    })
    .nullable(),
});

const articleDetailSchema = articleListItemSchema.extend({
  content: z.string(),
  images: z.array(z.string()).nullable().default([]),
  author_id: z.string().nullable(),
  category_id: z.string().nullable(),
});

export const listArticles = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("articles")
    .select(
      "id, title, slug, perex, image_url, status, published_at, created_at, updated_at, category:category_id(id, name, slug)",
    )
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) throw error;
  return z
    .array(articleListItemSchema)
    .parse((data ?? []).map((a) => ({ ...a, image_url: articleImage(a) })));
});

/** Najnovšie zverejnené aktuality pre malé okná na úvode. */
export const listLatestArticles = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("articles")
    .select("id, title, slug, image_url, published_at, updated_at")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(3);

  if (error) throw error;
  return (data ?? []).map((a) => ({
    id: a.id as string,
    title: a.title as string,
    slug: a.slug as string,
    published_at: a.published_at as string | null,
    image_url: articleImage(a),
  }));
});

export const getArticleBySlug = createServerFn({ method: "GET" })
  .validator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const { data: article, error } = await supabase
      .from("articles")
      .select(
        "id, title, slug, perex, content, image_url, images, status, published_at, created_at, updated_at, author_id, category_id, category:category_id(id, name, slug)",
      )
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();

    if (error) throw error;
    if (!article) return null;
    return articleDetailSchema.parse({ ...article, image_url: articleImage(article) });
  });

export const listAllArticles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("articles")
      .select(
        "id, title, slug, perex, image_url, status, published_at, created_at, author_name, category:category_id(id, name, slug)",
      )
      .order("updated_at", { ascending: false });

    if (error) throw error;
    return z.array(articleListItemSchema).parse(data ?? []);
  });

export const getArticleBySlugForEdit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { slug: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: article, error } = await context.supabase
      .from("articles")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();

    if (error) throw error;
    return article;
  });

const articleFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Nadpis je povinný"),
  slug: slugField,
  perex: z.string().optional(),
  content: z.string().min(1, "Obsah je povinný"),
  image_url: z.string().optional(),
  images: z.array(z.string()).optional(),
  category_id: z.string().uuid().optional(),
  status: z.enum(["draft", "published", "archived"]),
  published_at: publishedAtField,
});

// Po zverejnení aktuality vytvoríme flash správu na úvodnej stránke (platnosť 6 h),
// ktorá po kliknutí otvorí článok.
async function flashForPublishedArticle(
  supabase: { from: (t: string) => any },
  title: string,
  slug: string,
  authorId: string | null,
) {
  const link = `/aktuality/${slug}`;
  const { data: existing } = await supabase
    .from("flash_news")
    .select("id")
    .eq("link", link)
    .eq("is_active", true)
    .gt("expires_at", new Date().toISOString())
    .limit(1);
  if (existing && existing.length > 0) return;
  await supabase.from("flash_news").insert({
    message: title,
    severity: "info",
    source: "article",
    country: "SK",
    is_active: true,
    expires_at: new Date(Date.now() + 6 * 3600_000).toISOString(),
    link,
    author_id: authorId,
  });
}

export const saveArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => articleFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const values = {
      title: data.title,
      slug: data.slug,
      perex: data.perex || null,
      content: data.content,
      image_url: data.image_url || null,
      images: data.images ?? [],
      category_id: data.category_id || null,
      status: data.status,
      published_at:
        data.published_at || (data.status === "published" ? new Date().toISOString() : null),
      author_id: context.userId,
    };

    if (data.id) {
      const { data: prev } = await context.supabase
        .from("articles")
        .select("status, slug")
        .eq("id", data.id)
        .maybeSingle();
      const { data: article, error } = await context.supabase
        .from("articles")
        .update(values)
        .eq("id", data.id)
        .select("slug")
        .single();
      if (error) throw error;
      // zmenená adresa článku: odkaz vo Flash news musí ísť na novú
      if (prev?.slug && prev.slug !== data.slug) {
        await context.supabase
          .from("flash_news")
          .update({ link: `/aktuality/${data.slug}` })
          .eq("link", `/aktuality/${prev.slug}`);
      }
      if (data.status === "published" && prev?.status !== "published") {
        await flashForPublishedArticle(context.supabase, data.title, data.slug, context.userId);
      }
      return article;
    }

    const { data: article, error } = await context.supabase
      .from("articles")
      .insert(values)
      .select("slug")
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new Error("Článok s týmto slugom už existuje. Zmeň slug (URL adresu) článku.");
      }
      throw error;
    }
    if (data.status === "published") {
      await flashForPublishedArticle(context.supabase, data.title, data.slug, context.userId);
    }
    return article;
  });

export const deleteArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { error } = await context.supabase.from("articles").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
