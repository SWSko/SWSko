import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  type: z.string(),
});

export const listCategories = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, description, type")
    .order("name", { ascending: true });

  if (error) throw error;
  return z.array(categorySchema).parse(data ?? []);
});

const categoryFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Názov je povinný"),
  slug: z
    .string()
    .min(1, "Slug je povinný")
    .regex(/^[a-z0-9-]+$/, "Slug môže obsahovať len malé písmená, čísla a pomlčky"),
  description: z.string().optional(),
  type: z.enum(["article", "encyclopedia", "both"]),
});

export const saveCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => categoryFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    const values = {
      name: data.name,
      slug: data.slug,
      description: data.description || null,
      type: data.type,
    };

    if (data.id) {
      const { data: category, error } = await context.supabase
        .from("categories")
        .update(values)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw error;
      return category;
    }

    const { data: category, error } = await context.supabase
      .from("categories")
      .insert(values)
      .select("*")
      .single();
    if (error) throw error;
    return category;
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("categories").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
