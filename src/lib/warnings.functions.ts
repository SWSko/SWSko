import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

const warningSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  phenomenon: z.string(),
  level: z.string(),
  regions: z.array(z.string()),
  valid_from: z.string(),
  valid_to: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  author_id: z.string().nullable(),
});

export type Warning = z.infer<typeof warningSchema>;

export const listActiveWarnings = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("warnings")
    .select("*")
    .lte("valid_from", nowIso)
    .gte("valid_to", nowIso)
    .order("level", { ascending: false })
    .order("valid_from", { ascending: false });
  if (error) throw error;
  return z.array(warningSchema).parse(data ?? []);
});

export const listArchivedWarnings = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("warnings")
    .select("*")
    .lt("valid_to", nowIso)
    .order("valid_to", { ascending: false })
    .limit(50);
  if (error) throw error;
  return z.array(warningSchema).parse(data ?? []);
});

export const listAllWarnings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("warnings")
      .select("*")
      .order("valid_from", { ascending: false });
    if (error) throw error;
    return z.array(warningSchema).parse(data ?? []);
  });

export const getWarningById = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("warnings")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    return row;
  });

const warningFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "Nadpis je povinný"),
  description: z.string().min(1, "Popis je povinný"),
  phenomenon: z.enum([
    "thunderstorm",
    "wind",
    "rain",
    "snow",
    "ice",
    "fog",
    "heat",
    "cold",
    "flood",
    "other",
  ]),
  level: z.enum(["yellow", "orange", "red"]),
  regions: z.array(z.string()).default([]),
  valid_from: z.string(),
  valid_to: z.string(),
});

export const saveWarning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => warningFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    const values = {
      title: data.title,
      description: data.description,
      phenomenon: data.phenomenon,
      level: data.level,
      regions: data.regions,
      valid_from: data.valid_from,
      valid_to: data.valid_to,
      author_id: context.userId,
    };
    if (data.id) {
      const { data: row, error } = await context.supabase
        .from("warnings")
        .update(values)
        .eq("id", data.id)
        .select("id")
        .single();
      if (error) throw error;
      return row;
    }
    const { data: row, error } = await context.supabase
      .from("warnings")
      .insert(values)
      .select("id")
      .single();
    if (error) throw error;
    return row;
  });

export const deleteWarning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("warnings").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });