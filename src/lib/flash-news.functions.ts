import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

export const FLASH_SOURCES = ["manual", "article", "forecast"] as const;
export type FlashSource = (typeof FLASH_SOURCES)[number];

/** Krajina flash správy; "ALL" = zobrazí sa vo všetkých krajinách. */
export const FLASH_COUNTRIES = ["SK", "CZ", "AT", "PL", "HU", "ALL"] as const;
export type FlashCountry = (typeof FLASH_COUNTRIES)[number];

const flashSchema = z.object({
  id: z.string(),
  message: z.string(),
  severity: z.string(),
  source: z.enum(FLASH_SOURCES).default("manual"),
  is_active: z.boolean(),
  author_name: z.string().nullable(),
  published_at: z.string(),
  expires_at: z.string().nullable(),
  link: z.string().nullable().default(null),
  country: z.enum(FLASH_COUNTRIES).catch("SK").default("SK"),
});

export type FlashNews = z.infer<typeof flashSchema>;

const SELECT =
  "id, message, severity, source, is_active, author_name, published_at, expires_at, link, country";

const countryInput = z.object({
  country: z.enum(["SK", "CZ", "AT", "PL", "HU"]).default("SK"),
});

/** Aktívne flash správy zvolenej krajiny (plus tie pre všetky krajiny). */
export const listActiveFlashNews = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => countryInput.parse(input ?? {}))
  .handler(async ({ data: input }) => {
    const { purgeExpired } = await import("@/lib/cleanup.server");
    await purgeExpired();
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("flash_news")
      .select(SELECT)
      .eq("is_active", true)
      .in("country", [input.country, "ALL"])
      .order("published_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    const now = Date.now();
    return z
      .array(flashSchema)
      .parse(data ?? [])
      .filter((n) => !n.expires_at || new Date(n.expires_at).getTime() > now);
  });

export const listAllFlashNews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { purgeExpired } = await import("@/lib/cleanup.server");
    await purgeExpired();
    const { data, error } = await context.supabase
      .from("flash_news")
      .select(SELECT)
      .order("published_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return z.array(flashSchema).parse(data ?? []);
  });

const upsertSchema = z.object({
  id: z.string().optional(),
  message: z.string().min(3, "Správa je príliš krátka").max(300),
  severity: z.enum(["info", "warning", "danger"]),
  source: z.enum(FLASH_SOURCES).default("manual").optional(),
  is_active: z.boolean(),
  expires_at: z.string().nullable().optional(),
  country: z.enum(FLASH_COUNTRIES).optional(),
});

export const saveFlashNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (data.id) {
      // úprava (napr. skryť/zobraziť) mení len poslané polia – platnosť, zdroj
      // a krajina automatických správ ostávajú
      const update = {
        message: data.message.trim(),
        severity: data.severity,
        is_active: data.is_active,
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.expires_at !== undefined ? { expires_at: data.expires_at || null } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
      };
      const { error } = await context.supabase.from("flash_news").update(update).eq("id", data.id);
      if (error) throw error;
      return { id: data.id };
    }
    const payload = {
      message: data.message.trim(),
      severity: data.severity,
      source: data.source ?? "manual",
      is_active: data.is_active,
      expires_at: data.expires_at || null,
      country: data.country ?? "SK",
      author_id: context.userId,
    };
    const { data: row, error } = await context.supabase
      .from("flash_news")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw error;
    return { id: row.id as string };
  });

export const deleteFlashNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("flash_news").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
