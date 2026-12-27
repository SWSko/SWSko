import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";
import { setResponseHeader } from "@tanstack/react-start/server";
import { withIceRisks } from "./ice-risk";
import { EMPTY_DISTRICT_WARNINGS, MAX_LEVELS, type DistrictWarnings } from "./district-warnings";

/** Uložené v site_settings (zapisovať môže len admin podľa RLS), netreba novú tabuľku. */
export const DISTRICT_WARNINGS_KEY = "district_warnings";

const levelSchema = z.number().int().min(1).max(MAX_LEVELS);
const stormLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const layerSchema = z.object({
  labels: z.array(z.string().max(60)).min(1).max(MAX_LEVELS),
  colors: z
    .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
    .max(MAX_LEVELS)
    .optional(),
  districts: z.record(z.string().max(80), levelSchema),
  intensity: z.record(z.string().max(80), stormLevelSchema).optional(),
  notes: z.record(z.string().max(80), z.string().max(80)).optional(),
});
const javSchema = z.enum(["burky", "dazd", "sneh", "vietor", "mrznuci_dazd", "poladovica"]);

const warningsSchema = z.object({
  published: z.boolean().default(false),
  valid_from: z.string().nullable().default(null),
  valid_to: z.string().nullable().default(null),
  note: z.string().max(400).default(""),
  updated_at: z.string().nullable().default(null),
  layers: z.record(javSchema, layerSchema).default({}),
});

function parseSetting(value: unknown): DistrictWarnings {
  const parsed = warningsSchema.safeParse(value);
  return parsed.success ? (parsed.data as DistrictWarnings) : EMPTY_DISTRICT_WARNINGS;
}

/** Verejné čítanie: zverejnené a ešte platné upozornenia + automatické riziko poľadovice. */
export const getDistrictWarnings = createServerFn({ method: "GET" }).handler(async () => {
  // Nikde neukladať do medzipamäte: zrušenie zverejnenia sa musí prejaviť hneď.
  setResponseHeader("Cache-Control", "no-store, max-age=0");
  const supabase = createServerSupabaseClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", DISTRICT_WARNINGS_KEY)
    .maybeSingle();
  const w = parseSetting(data?.value);
  const expired = !!w.valid_to && new Date(w.valid_to).getTime() < Date.now();
  // automatické riziko poľadovice (mrholenie alebo dážď pri mraze); jeho výpadok nesmie skryť upozornenia
  const risks = await (async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadIceRisks } = await import("./ice-risk.server");
    return loadIceRisks(supabaseAdmin);
  })().catch((e: unknown) => {
    console.error("ice risks", e);
    return [];
  });
  return withIceRisks(w.published && !expired ? w : null, risks);
});

/** Admin vidí aj nezverejnený koncept. */
export const getDistrictWarningsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", DISTRICT_WARNINGS_KEY)
      .maybeSingle();
    if (error) throw error;
    return parseSetting(data?.value);
  });

export const saveDistrictWarnings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => warningsSchema.omit({ updated_at: true }).parse(input))
  .handler(async ({ data, context }) => {
    // Predchádzajúci stav kvôli push len pre novo pridané okresy.
    const { data: prevRow } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", DISTRICT_WARNINGS_KEY)
      .maybeSingle();
    const prev = prevRow ? parseSetting(prevRow.value) : null;
    const value = { ...data, note: data.note.trim(), updated_at: new Date().toISOString() };
    const { error } = await context.supabase.from("site_settings").upsert({
      key: DISTRICT_WARNINGS_KEY,
      value,
      updated_at: value.updated_at,
    });
    if (error) throw error;
    try {
      const { pushNewDistrictWarnings } = await import("./district-warnings-push.server");
      await pushNewDistrictWarnings(prev, value as DistrictWarnings);
    } catch (e) {
      console.error("district warnings push", e);
    }
    return value as DistrictWarnings;
  });
