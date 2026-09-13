import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaff } from "@/lib/require-staff";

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

const entryListItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  content: z.string(),
  image_url: z.string().nullable(),
  status: z.string(),
  published_at: z.string().nullable(),
  created_at: z.string(),
  category: z
    .object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
    })
    .nullable(),
});

export type EncyclopediaListItem = z.infer<typeof entryListItemSchema>;

export const listEncyclopediaEntries = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("encyclopedia_entries")
    .select(
      "id, title, slug, content, image_url, status, published_at, created_at, category:category_id(id, name, slug)",
    )
    .eq("status", "published")
    .order("title", { ascending: true });

  if (error) throw error;
  return z.array(entryListItemSchema).parse(data ?? []);
});

export const getEncyclopediaEntryBySlug = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const { data: entry, error } = await supabase
      .from("encyclopedia_entries")
      .select(
        "id, title, slug, content, image_url, status, published_at, created_at, author_id, category_id, category:category_id(id, name, slug)",
      )
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();

    if (error) throw error;
    return entry;
  });

export const listAllEncyclopediaEntries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("encyclopedia_entries")
      .select(
        "id, title, slug, content, image_url, status, published_at, created_at, category:category_id(id, name, slug)",
      )
      .order("updated_at", { ascending: false });

    if (error) throw error;
    return data ?? [];
  });

export const getEncyclopediaEntryBySlugForEdit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: entry, error } = await context.supabase
      .from("encyclopedia_entries")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();

    if (error) throw error;
    return entry;
  });

const entryFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Nadpis je povinný"),
  slug: slugField,
  content: z.string().min(1, "Obsah je povinný"),
  image_url: z.string().optional(),
  category_id: z.string().uuid().optional(),
  status: z.enum(["draft", "published", "archived"]),
  published_at: publishedAtField,
});

export const saveEncyclopediaEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => entryFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context.supabase, context.userId);

    const values = {
      title: data.title,
      slug: data.slug,
      content: data.content,
      image_url: data.image_url || null,
      category_id: data.category_id || null,
      status: data.status,
      published_at:
        data.published_at || (data.status === "published" ? new Date().toISOString() : null),
      author_id: context.userId,
    };

    if (data.id) {
      const { data: entry, error } = await context.supabase
        .from("encyclopedia_entries")
        .update(values)
        .eq("id", data.id)
        .select("slug")
        .single();
      if (error) throw error;
      return entry;
    }

    const { data: entry, error } = await context.supabase
      .from("encyclopedia_entries")
      .insert(values)
      .select("slug")
      .single();
    if (error) throw error;
    return entry;
  });

export const deleteEncyclopediaEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertStaff(context.supabase, context.userId);

    const { error } = await context.supabase
      .from("encyclopedia_entries")
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
