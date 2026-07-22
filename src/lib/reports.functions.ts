import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

const reportSchema = z.object({
  id: z.string(),
  typ_javu: z.string(),
  lokalita: z.string(),
  okres: z.string().nullable(),
  text_hlasenia: z.string().nullable(),
  obrazok_url: z.string().nullable(),
  author_id: z.string().nullable(),
  author_name: z.string().nullable(),
  lat: z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v))),
  lon: z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v))),
  created_at: z.string(),
});

export type Report = z.infer<typeof reportSchema>;

export const listReports = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("reports")
    .select("id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_id, author_name, lat, lon, created_at")
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return z.array(reportSchema).parse(data ?? []);
});

export const listReportsByOkres = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("reports")
    .select("okres")
    .gte("created_at", cutoff)
    .not("okres", "is", null);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const key = (row as { okres: string | null }).okres;
    if (!key) continue;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
});

const createReportSchema = z.object({
  typ_javu: z.string().min(1, "Typ javu je povinný").max(80),
  lokalita: z.string().trim().min(2, "Lokalita je povinná").max(120),
  okres: z.string().trim().max(80).optional().nullable(),
  text_hlasenia: z.string().trim().max(2000).optional().nullable(),
  obrazok_url: z.string().trim().url().max(500).optional().nullable().or(z.literal("")),
  author_name: z.string().trim().min(2).max(60).optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lon: z.number().min(-180).max(180).optional().nullable(),
});

// Anonymous-friendly submit: uses anon client so anyone can insert.
export const createReport = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createReportSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const values = {
      typ_javu: data.typ_javu,
      lokalita: data.lokalita,
      okres: data.okres?.trim() || null,
      text_hlasenia: data.text_hlasenia?.trim() || null,
      obrazok_url: data.obrazok_url ? data.obrazok_url : null,
      author_id: null as string | null,
      author_name: data.author_name?.trim() || "Anonym",
      lat: data.lat ?? null,
      lon: data.lon ?? null,
    };
    const { data: row, error } = await supabase.from("reports").insert(values).select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reports").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });