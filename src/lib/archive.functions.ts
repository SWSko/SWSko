import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

const archivedSchema = z.object({
  id: z.string(),
  typ_javu: z.string(),
  lokalita: z.string(),
  okres: z.string().nullable(),
  text_hlasenia: z.string().nullable(),
  obrazok_url: z.string().nullable(),
  author_name: z.string().nullable(),
  lat: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  lon: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  is_auto: z.boolean().nullable().transform((v) => v ?? false),
  created_at: z.string(),
});

export type ArchivedReport = z.infer<typeof archivedSchema>;

const filterSchema = z.object({
  /** koľko dní dozadu (1 = dnes, 7 = týždeň, 30 = mesiac) */
  days: z.number().int().min(1).max(30).default(1),
  okres: z.string().trim().max(80).optional().nullable(),
  typ: z.string().trim().max(80).optional().nullable(),
});

export type ArchiveFilter = z.infer<typeof filterSchema>;

/** Archív hlásení — hlásenia, ktoré už zmizli z mapy, ale uchovávame ich 30 dní. */
export const listArchivedReports = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => filterSchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - data.days * 86_400_000).toISOString();
    let query = supabase
      .from("reports_archive")
      .select(
        "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, is_auto, created_at",
      )
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500);
    if (data.okres) query = query.eq("okres", data.okres);
    if (data.typ) query = query.eq("typ_javu", data.typ);
    const { data: rows, error } = await query;
    if (error) throw error;
    return z.array(archivedSchema).parse(rows ?? []);
  });
