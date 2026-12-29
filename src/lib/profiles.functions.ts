import type { CountryCode } from "@/lib/countries";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isReservedName } from "@/lib/report-input";
import { isStaff } from "@/lib/staff-check";

const countrySchema = z.enum(["SK", "CZ", "AT", "PL", "HU"]);

const placeSchema = z.object({
  name: z.string().min(1).max(80),
  okres: z.string().min(1).max(80),
  country: countrySchema.default("SK"),
});
export type FavoritePlace = z.infer<typeof placeSchema>;

const profileSchema = z.object({
  id: z.string(),
  username: z.string().nullable(),
  display_name: z.string().nullable(),
  avatar_url: z.string().nullable(),
  bio: z.string().nullable(),
  created_at: z.string(),
  favorite_places: z.array(placeSchema).default([]),
  favorite_stations: z.array(z.string().min(1).max(64)).default([]),
  home_okres: z.string().nullable().default(null),
  /** nepovinná obec v okrese home_okres (len Slovensko) */
  home_obec: z.string().nullable().default(null),
  home_country: countrySchema.default("SK"),
  notif_countries: z.array(countrySchema).default(["SK"]),
  notif_flash: z.boolean().default(true),
  notif_forecast: z.boolean().default(true),
  notif_article: z.boolean().default(true),
  notif_storm: z.boolean().default(true),
  notif_report: z.boolean().default(true),
  notif_storm_all: z.boolean().default(false),
  notif_wind: z.boolean().default(true),
  notif_rain_nowcast: z.boolean().default(true),
  notif_frost: z.boolean().default(false),
  notif_quake: z.boolean().default(false),
  notif_morning: z.boolean().default(false),
  quiet_hours_enabled: z.boolean().default(false),
  quiet_from: z.number().int().min(0).max(23).default(22),
  quiet_to: z.number().int().min(0).max(23).default(7),
  quiet_allow_severe: z.boolean().default(true),
});

/**
 * Opt-in voľby (mráz, zemetrasenia, ranný súhrn) sa čítajú a ukladajú zvlášť, aby chýbajúci
 * stĺpec v databáze nerozbil načítanie ani uloženie zvyšku profilu.
 */
type OptInColumn = "notif_frost" | "notif_quake" | "notif_morning";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readOptIn(supabase: any, userId: string, column: OptInColumn): Promise<boolean> {
  const { data, error } = await supabase
    .from("profiles")
    .select(column)
    .eq("id", userId)
    .maybeSingle();
  return !error && data?.[column] === true;
}

/** Domáca obec – tiež zvlášť, kým databáza stĺpec nemá. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readHomeObec(supabase: any, userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("home_obec")
    .eq("id", userId)
    .maybeSingle();
  return !error && typeof data?.home_obec === "string" ? data.home_obec : null;
}

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select(
        "id, username, display_name, avatar_url, bio, created_at, favorite_places, favorite_stations, home_okres, home_country, notif_countries, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind, notif_rain_nowcast, quiet_hours_enabled, quiet_from, quiet_to, quiet_allow_severe",
      )
      .eq("id", context.userId)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      const row = data as unknown as Record<string, unknown>;
      const raw = Array.isArray(row["favorite_places"]) ? row["favorite_places"] : [];
      row["favorite_places"] = raw
        .map((p) => placeSchema.safeParse(p))
        .filter((r) => r.success)
        .map((r) => r.data);
      const rawStations = Array.isArray(row["favorite_stations"]) ? row["favorite_stations"] : [];
      row["favorite_stations"] = rawStations.filter((s) => typeof s === "string");
      const rawCountries = Array.isArray(row["notif_countries"]) ? row["notif_countries"] : [];
      const cleaned = rawCountries.filter((c) => c === "SK" || c === "CZ" || c === "AT");
      row["notif_countries"] = cleaned.length ? cleaned : ["SK"];
      row["notif_frost"] = await readOptIn(context.supabase, context.userId, "notif_frost");
      row["notif_quake"] = await readOptIn(context.supabase, context.userId, "notif_quake");
      row["notif_morning"] = await readOptIn(context.supabase, context.userId, "notif_morning");
      row["home_obec"] = await readHomeObec(context.supabase, context.userId);
    }
    return profileSchema.parse(
      data ?? {
        id: context.userId,
        username: null,
        display_name: null,
        avatar_url: null,
        bio: null,
        created_at: new Date().toISOString(),
        favorite_places: [],
        favorite_stations: [],
        home_okres: null,
        home_country: "SK",
        notif_countries: ["SK"],
        notif_flash: true,
        notif_forecast: true,
        notif_article: true,
        notif_storm: true,
        notif_report: true,
        notif_storm_all: false,
        notif_wind: true,
        notif_rain_nowcast: true,
        quiet_hours_enabled: false,
        quiet_from: 22,
        quiet_to: 7,
        quiet_allow_severe: true,
      },
    );
  });

export const getProfileById = createServerFn({ method: "GET" })
  .validator((input: { id: string }) => input)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, created_at")
      .eq("id", data.id)
      .maybeSingle();

    if (error) throw error;
    return profile;
  });

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const profileFormSchema = z.object({
  username: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .min(3, "Používateľské meno musí mať aspoň 3 znaky.")
      .max(30, "Používateľské meno môže mať najviac 30 znakov.")
      .nullable()
      .optional(),
  ),
  display_name: z.preprocess(
    emptyToNull,
    z.string().trim().max(100, "Meno môže mať najviac 100 znakov.").nullable().optional(),
  ),
  avatar_url: z.preprocess(
    emptyToNull,
    z.string().url("Adresa obrázka nie je platná.").nullable().optional(),
  ),
  bio: z.preprocess(
    emptyToNull,
    z.string().max(500, "Text o tebe môže mať najviac 500 znakov.").nullable().optional(),
  ),
  favorite_places: z.array(placeSchema).max(3).optional(),
  favorite_stations: z.array(z.string().min(1).max(64)).max(30).optional(),
  home_okres: z.preprocess(emptyToNull, z.string().max(80).nullable().optional()),
  home_obec: z.preprocess(emptyToNull, z.string().max(80).nullable().optional()),
  home_country: countrySchema.optional(),
  notif_countries: z.array(countrySchema).min(1).max(3).optional(),
  notif_flash: z.boolean().optional(),
  notif_forecast: z.boolean().optional(),
  notif_article: z.boolean().optional(),
  notif_storm: z.boolean().optional(),
  notif_report: z.boolean().optional(),
  notif_storm_all: z.boolean().optional(),
  notif_wind: z.boolean().optional(),
  notif_rain_nowcast: z.boolean().optional(),
  notif_frost: z.boolean().optional(),
  notif_quake: z.boolean().optional(),
  notif_morning: z.boolean().optional(),
  quiet_hours_enabled: z.boolean().optional(),
  quiet_from: z.number().int().min(0).max(23).optional(),
  quiet_to: z.number().int().min(0).max(23).optional(),
  quiet_allow_severe: z.boolean().optional(),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => profileFormSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Voľbu krajín upozornení môžu meniť len admini/moderátori; bežný používateľ
    // dostáva upozornenia podľa svojej domovskej krajiny.
    // Pod menom webu alebo tímu môže vystupovať len tím.
    if (
      [data.username, data.display_name].some((n) => n && isReservedName(n)) &&
      !(await isStaff(context))
    ) {
      throw new Error("Toto meno je vyhradené pre tím SWS. Zvoľ si prosím iné.");
    }

    let notifCountries: CountryCode[] | undefined;
    if (data.notif_countries !== undefined) {
      notifCountries = (await isStaff(context)) ? [...new Set(data.notif_countries)] : undefined;
    }

    const changes = {
      // Aktualizuj len polia, ktoré prišli v požiadavke – inak by čiastočné
      // uloženie (napr. len obľúbené stanice) vymazalo meno či avatar.
      ...(data.username === undefined ? {} : { username: data.username || null }),
      ...(data.display_name === undefined ? {} : { display_name: data.display_name || null }),
      ...(data.avatar_url === undefined ? {} : { avatar_url: data.avatar_url || null }),
      ...(data.bio === undefined ? {} : { bio: data.bio || null }),
      ...(data.favorite_places === undefined ? {} : { favorite_places: data.favorite_places }),
      ...(data.favorite_stations === undefined
        ? {}
        : { favorite_stations: data.favorite_stations }),
      ...(data.home_okres === undefined ? {} : { home_okres: data.home_okres }),
      ...(data.home_country === undefined ? {} : { home_country: data.home_country }),
      ...(notifCountries === undefined ? {} : { notif_countries: notifCountries }),
      ...(data.notif_flash === undefined ? {} : { notif_flash: data.notif_flash }),
      ...(data.notif_forecast === undefined ? {} : { notif_forecast: data.notif_forecast }),
      ...(data.notif_article === undefined ? {} : { notif_article: data.notif_article }),
      ...(data.notif_storm === undefined ? {} : { notif_storm: data.notif_storm }),
      ...(data.notif_report === undefined ? {} : { notif_report: data.notif_report }),
      ...(data.notif_storm_all === undefined ? {} : { notif_storm_all: data.notif_storm_all }),
      ...(data.notif_wind === undefined ? {} : { notif_wind: data.notif_wind }),
      ...(data.notif_rain_nowcast === undefined
        ? {}
        : { notif_rain_nowcast: data.notif_rain_nowcast }),
      ...(data.quiet_hours_enabled === undefined
        ? {}
        : { quiet_hours_enabled: data.quiet_hours_enabled }),
      ...(data.quiet_from === undefined ? {} : { quiet_from: data.quiet_from }),
      ...(data.quiet_to === undefined ? {} : { quiet_to: data.quiet_to }),
      ...(data.quiet_allow_severe === undefined
        ? {}
        : { quiet_allow_severe: data.quiet_allow_severe }),
    };

    // zmena samotného okresu (uvítanie po registrácii): obec z iného okresu už neplatí
    if (data.home_okres && data.home_obec === undefined) {
      await context.supabase
        .from("profiles")
        .update({ home_obec: null } as never)
        .eq("id", context.userId)
        .neq("home_okres", data.home_okres);
    }

    const { error } = await context.supabase
      .from("profiles")
      .update(changes)
      .eq("id", context.userId);

    if (error?.code === "23505") throw new Error("Toto používateľské meno už niekto používa.");
    if (error) {
      console.error("updateProfile", error.message);
      throw new Error("Profil sa nepodarilo uložiť. Skús to prosím znova.");
    }

    if (data.notif_frost !== undefined) {
      const { error: frostError } = await context.supabase
        .from("profiles")
        .update({ notif_frost: data.notif_frost } as never)
        .eq("id", context.userId);
      // Kým databáza stĺpec nemá, vypnutú voľbu ticho preskočíme.
      if (frostError && data.notif_frost) {
        throw new Error("Upozornenia na mráz zatiaľ nie je možné zapnúť.");
      }
    }
    if (data.notif_quake !== undefined) {
      const { error: quakeError } = await context.supabase
        .from("profiles")
        .update({ notif_quake: data.notif_quake } as never)
        .eq("id", context.userId);
      if (quakeError && data.notif_quake) {
        throw new Error("Upozornenia na zemetrasenia zatiaľ nie je možné zapnúť.");
      }
    }
    if (data.notif_morning !== undefined) {
      const { error: morningError } = await context.supabase
        .from("profiles")
        .update({ notif_morning: data.notif_morning } as never)
        .eq("id", context.userId);
      if (morningError && data.notif_morning) {
        throw new Error("Ranný súhrn zatiaľ nie je možné zapnúť.");
      }
    }
    // naposledy – chyba tu nesmie zabrániť uloženiu ostatných volieb
    if (data.home_obec !== undefined) {
      const { error: obecError } = await context.supabase
        .from("profiles")
        .update({ home_obec: data.home_obec } as never)
        .eq("id", context.userId);
      if (obecError && data.home_obec) {
        throw new Error("Obec zatiaľ nie je možné uložiť, ostatné zmeny sú uložené.");
      }
    }
    return { ok: true };
  });

export const hasRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { role: "admin" | "moderator" | "user" }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: data.role,
    });

    if (error) throw error;
    return !!result;
  });
