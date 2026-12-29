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

/**
 * Slová na hľadanie. Čiarka, zátvorky, úvodzovky a zástupné znaky majú v dopyte databázy
 * vlastný význam, preto sa berú ako medzery.
 */
export function searchWords(q: string): string[] {
  const words = q.split(/[\s,()"'\\%*_;:]+/).filter(Boolean);
  const long = words.filter((w) => w.length > 1);
  return (long.length ? long : words).slice(0, 6);
}

/** Podmienka „slovo je aspoň v jednom stĺpci“. */
const anyColumn = (columns: string[], word: string) =>
  columns.map((c) => `${c}.ilike."%${word}%"`).join(",");

/** Fulltextové (jednoduché) vyhľadávanie naprieč aktualitami, SWSkopédiou a predpoveďami. */
export const searchSite = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ q: z.string().trim().max(80) }).parse(input))
  .handler(async ({ data }): Promise<SearchHit[]> => {
    const words = searchWords(data.q);
    if (words.join("").length < 2) return [];
    const supabase = createServerSupabaseClient();
    // každé hľadané slovo musí byť v zázname (podmienky sa spájajú cez „a zároveň“)
    const columns = ["title", "content"];
    let articlesQuery = supabase
      .from("articles")
      .select("title, slug, perex, content, published_at")
      .eq("status", "published");
    let encyclopediaQuery = supabase
      .from("encyclopedia_entries")
      .select("title, slug, content, published_at")
      .eq("status", "published");
    let forecastsQuery = supabase
      .from("forecasts")
      .select("id, title, content, published_at")
      .eq("is_published", true);
    for (const word of words) {
      articlesQuery = articlesQuery.or(anyColumn(["title", "perex", "content"], word));
      encyclopediaQuery = encyclopediaQuery.or(anyColumn(columns, word));
      forecastsQuery = forecastsQuery.or(anyColumn(columns, word));
    }

    const [articles, encyclopedia, forecasts] = await Promise.all([
      articlesQuery.order("published_at", { ascending: false }).limit(20),
      encyclopediaQuery.order("published_at", { ascending: false }).limit(20),
      forecastsQuery.order("published_at", { ascending: false }).limit(20),
    ]);

    const failed = articles.error ?? encyclopedia.error ?? forecasts.error;
    if (failed) {
      console.error("searchSite", failed.message);
      throw new Error("Vyhľadávanie teraz nefunguje. Skús to prosím znova.");
    }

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
