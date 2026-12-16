import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

export type SearchHit = {
  kind: "article" | "encyclopedia" | "forecast";
  title: string;
  slugOrId: string;
  perex: string | null;
  publishedAt: string | null;
};

function clean(v: string | null | undefined): string | null {
  if (!v) return null;
  const text = v
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, 160) : null;
}

/** Fulltextové (jednoduché) vyhľadávanie naprieč aktualitami, SWSkopédiou a predpoveďami. */
export const searchSite = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ q: z.string().trim().max(80) }).parse(input))
  .handler(async ({ data }): Promise<SearchHit[]> => {
    const q = data.q.trim();
    if (q.length < 2) return [];
    const supabase = createServerSupabaseClient();
    const like = `%${q}%`;

    const [articles, encyclopedia, forecasts] = await Promise.all([
      supabase
        .from("articles")
        .select("title, slug, perex, content, published_at")
        .eq("status", "published")
        .or(`title.ilike.${like},perex.ilike.${like},content.ilike.${like}`)
        .order("published_at", { ascending: false })
        .limit(20),
      supabase
        .from("encyclopedia_entries")
        .select("title, slug, content, published_at")
        .eq("status", "published")
        .or(`title.ilike.${like},content.ilike.${like}`)
        .order("published_at", { ascending: false })
        .limit(20),
      supabase
        .from("forecasts")
        .select("id, title, content, published_at")
        .eq("is_published", true)
        .or(`title.ilike.${like},content.ilike.${like}`)
        .order("published_at", { ascending: false })
        .limit(20),
    ]);

    const hits: SearchHit[] = [];
    for (const a of articles.data ?? []) {
      hits.push({
        kind: "article",
        title: a.title as string,
        slugOrId: a.slug as string,
        perex: clean((a.perex as string | null) ?? (a.content as string | null)),
        publishedAt: (a.published_at as string | null) ?? null,
      });
    }
    for (const e of encyclopedia.data ?? []) {
      hits.push({
        kind: "encyclopedia",
        title: e.title as string,
        slugOrId: e.slug as string,
        perex: clean(e.content as string | null),
        publishedAt: (e.published_at as string | null) ?? null,
      });
    }
    for (const f of forecasts.data ?? []) {
      hits.push({
        kind: "forecast",
        title: f.title as string,
        slugOrId: f.id as string,
        perex: clean(f.content as string | null),
        publishedAt: (f.published_at as string | null) ?? null,
      });
    }
    return hits
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .slice(0, 40);
  });
