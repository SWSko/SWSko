import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerSupabaseClient } from "./supabase-helpers";

export const STORM_FORECAST_KEY = "storm_forecast";

const stormForecastSchema = z.object({
  enabled: z.boolean().default(false),
  image_url: z.string().default(""),
  valid_from: z.string().nullable().default(null),
  valid_to: z.string().nullable().default(null),
  note: z.string().default(""),
  updated_at: z.string().nullable().default(null),
});

export type StormForecast = z.infer<typeof stormForecastSchema>;

export const EMPTY_STORM_FORECAST: StormForecast = {
  enabled: false,
  image_url: "",
  valid_from: null,
  valid_to: null,
  note: "",
  updated_at: null,
};

function parseSetting(value: unknown): StormForecast {
  const parsed = stormForecastSchema.safeParse(value);
  return parsed.success ? parsed.data : EMPTY_STORM_FORECAST;
}

/** Verejné čítanie — vráti predpoveď len ak je zapnutá a stále platná. */
export const getStormForecast = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", STORM_FORECAST_KEY)
    .maybeSingle();
  const setting = parseSetting(data?.value);
  if (!setting.enabled || !setting.image_url) return null;
  if (setting.valid_to && new Date(setting.valid_to).getTime() < Date.now()) return null;
  return setting;
});

/** Načítanie pre admina vrátane vypnutej alebo neplatnej predpovede. */
export const getStormForecastAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", STORM_FORECAST_KEY)
      .maybeSingle();
    if (error) throw error;
    return parseSetting(data?.value);
  });

const saveSchema = z.object({
  enabled: z.boolean(),
  image_url: z.string().max(2000),
  valid_from: z.string().nullable(),
  valid_to: z.string().nullable(),
  note: z.string().max(400),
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
      updated_at: new Date().toISOString(),
    };
    const { error } = await context.supabase.from("site_settings").upsert({
      key: STORM_FORECAST_KEY,
      value,
      updated_at: value.updated_at as string,
    });
    if (error) throw error;
    return value;
  });