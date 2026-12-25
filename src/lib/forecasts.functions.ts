import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";
import { forecastExcerpt } from "./forecast-excerpt";
import { stripImageMarkers } from "./inline-images";

const forecastSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  image_url: z.string().nullable(),
  author_id: z.string().nullable(),
  published_at: z.string(),
  is_published: z.boolean(),
  created_at: z.string(),
});

export type Forecast = z.infer<typeof forecastSchema>;

export const listPublishedForecasts = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("forecasts")
    .select("id, title, content, image_url, author_id, published_at, is_published, created_at")
    .eq("is_published", true)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return z.array(forecastSchema).parse(data ?? []);
});

export type LatestForecast = { id: string; title: string; published_at: string; excerpt: string };

/** Najnovšia zverejnená predpoveď pre úvod – len nadpis a krátky úryvok. */
export const getLatestForecast = createServerFn({ method: "GET" }).handler(
  async (): Promise<LatestForecast | null> => {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("forecasts")
      .select("id, title, content, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { content, ...rest } = data;
    return { ...rest, excerpt: forecastExcerpt(stripImageMarkers(content)) };
  },
);

export const listAllForecasts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("forecasts")
      .select("id, title, content, image_url, author_id, published_at, is_published, created_at")
      .order("published_at", { ascending: false });
    if (error) throw error;
    return z.array(forecastSchema).parse(data ?? []);
  });

export const getPublicForecastById = createServerFn({ method: "GET" })
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const { data: row, error } = await supabase
      .from("forecasts")
      .select("id, title, content, image_url, author_id, published_at, is_published, created_at")
      .eq("id", data.id)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throw error;
    return row ? forecastSchema.parse(row) : null;
  });

export const getForecastById = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("forecasts")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    return row;
  });

// Po zverejnení predpovede vytvoríme flash správu na úvodnej stránke (platnosť 6 h),
// ktorá po kliknutí otvorí danú predpoveď.
async function flashForPublishedForecast(
  supabase: { from: (t: string) => any },
  title: string,
  id: string,
  authorId: string,
) {
  const link = `/predpovede/${id}`;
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
    source: "forecast",
    country: "SK",
    is_active: true,
    expires_at: new Date(Date.now() + 6 * 3600_000).toISOString(),
    link,
    author_id: authorId,
  });
}

const forecastFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Nadpis je povinný"),
  content: z.string().min(1, "Obsah je povinný"),
  image_url: z.string().optional(),
  is_published: z.boolean(),
  published_at: z.string().optional(),
});

export const saveForecast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => forecastFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    const values = {
      title: data.title,
      content: data.content,
      image_url: data.image_url || null,
      is_published: data.is_published,
      published_at: data.published_at || new Date().toISOString(),
      author_id: context.userId,
    };
    if (data.id) {
      const { data: prev } = await context.supabase
        .from("forecasts")
        .select("is_published")
        .eq("id", data.id)
        .maybeSingle();
      const { data: row, error } = await context.supabase
        .from("forecasts")
        .update(values)
        .eq("id", data.id)
        .select("id")
        .single();
      if (error) throw error;
      if (data.is_published && !prev?.is_published) {
        await flashForPublishedForecast(context.supabase, data.title, data.id, context.userId);
      }
      return row;
    }
    const { data: row, error } = await context.supabase
      .from("forecasts")
      .insert(values)
      .select("id")
      .single();
    if (error) throw error;
    if (data.is_published) {
      await flashForPublishedForecast(
        context.supabase,
        data.title,
        row.id as string,
        context.userId,
      );
    }
    return row;
  });

export const deleteForecast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("forecasts").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
