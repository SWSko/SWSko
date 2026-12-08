import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

/** Mapy predpovede, ktoré admin nahráva: búrky a sneh. */
export type ForecastKind = "burky" | "sneh";

export const STORM_FORECAST_KEY = "storm_forecast";
export const SNOW_FORECAST_KEY = "snow_forecast";
const KEY: Record<ForecastKind, string> = { burky: STORM_FORECAST_KEY, sneh: SNOW_FORECAST_KEY };

const kindSchema = z.object({ kind: z.enum(["burky", "sneh"]).default("burky") });

const stormForecastSchema = z.object({
  enabled: z.boolean().default(false),
  image_url: z.string().default(""),
  valid_from: z.string().nullable().default(null),
  valid_to: z.string().nullable().default(null),
  note: z.string().default(""),
  /** Vyrezať z obrázka len Slovensko (inak sa zobrazí celý obrázok). */
  cutout: z.boolean().default(true),
  updated_at: z.string().nullable().default(null),
});

export type StormForecast = z.infer<typeof stormForecastSchema>;

export const EMPTY_STORM_FORECAST: StormForecast = {
  enabled: false,
  image_url: "",
  valid_from: null,
  valid_to: null,
  note: "",
  cutout: true,
  updated_at: null,
};

function parseSetting(value: unknown): StormForecast {
  const parsed = stormForecastSchema.safeParse(value);
  return parsed.success ? parsed.data : EMPTY_STORM_FORECAST;
}

/** Verejné čítanie — vráti predpoveď len ak je zapnutá a stále platná. */
export const getStormForecast = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => kindSchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const { data: row } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", KEY[data.kind])
      .maybeSingle();
    const setting = parseSetting(row?.value);
    if (!setting.enabled || !setting.image_url) return null;
    if (setting.valid_to && new Date(setting.valid_to).getTime() < Date.now()) return null;
    return setting;
  });

/** Načítanie pre admina vrátane vypnutej alebo neplatnej predpovede. */
export const getStormForecastAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kindSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", KEY[data.kind])
      .maybeSingle();
    if (error) throw error;
    return parseSetting(row?.value);
  });

const saveSchema = z.object({
  kind: z.enum(["burky", "sneh"]).default("burky"),
  enabled: z.boolean(),
  image_url: z.string().max(2000),
  valid_from: z.string().nullable(),
  valid_to: z.string().nullable(),
  note: z.string().max(400),
  cutout: z.boolean().default(true),
});

export const saveStormForecast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => saveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const value: StormForecast = {
      enabled: data.enabled,
      image_url: data.image_url.trim(),
      valid_from: data.valid_from || null,
      valid_to: data.valid_to || null,
      note: data.note.trim(),
      cutout: data.cutout,
      updated_at: new Date().toISOString(),
    };
    const { error } = await context.supabase.from("site_settings").upsert({
      key: KEY[data.kind],
      value,
      updated_at: value.updated_at as string,
    });
    if (error) throw error;
    return value;
  });
