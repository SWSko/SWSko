import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaff } from "@/lib/staff-check";
import { createServerSupabaseClient, slugify } from "@/lib/supabase-helpers";
import {
  STORY_MAX_AGE_DAYS,
  STORY_MAX_HOURS,
  storyDataSchema,
  type StoryData,
  type StoryKind,
  type StorySlot,
  type StoryStrike,
} from "@/lib/weather-story";

export type StoryListItem = {
  id: string;
  slug: string;
  kind: StoryKind;
  title: string;
  lead: string;
  from_at: string;
  to_at: string;
  image_url: string | null;
  status: "draft" | "published";
};
export type Story = StoryListItem & { data: StoryData };

const LIST = "id, slug, kind, title, lead, from_at, to_at, image_url, status";
/** Kým databáza tabuľku nemá, zoznam je prázdny – nie chybový. */
const missingTable = (error: { code?: string }) =>
  error.code === "42P01" || error.code === "PGRST205";
const HOUR = 3_600_000;

/** Administrácia: merania (a blesky) jednej hodiny. */
export const getStoryHour = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z.object({ start: z.number().int().multipleOf(HOUR), strikes: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ slots: StorySlot[]; strikes: StoryStrike[] }> => {
    await assertStaff(context);
    if (data.start > Date.now() || data.start < Date.now() - (STORY_MAX_AGE_DAYS + 1) * 24 * HOUR)
      throw new Error("Pre toto obdobie nemáme merania.");
    const { loadStorySlots, loadStoryStrikes } = await import("@/lib/weather-stories.server");
    const [slots, strikes] = await Promise.all([
      loadStorySlots(data.start),
      data.strikes
        ? loadStoryStrikes(
            context.supabase as unknown as SupabaseClient,
            data.start,
            data.start + HOUR,
          )
        : [],
    ]);
    return { slots, strikes };
  });

/** Administrácia: zoznam radarových snímok pre obdobie. */
export const getStoryRadarFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({ from: z.string().datetime(), to: z.string().datetime() })
      .refine((r) => {
        const hours = (Date.parse(r.to) - Date.parse(r.from)) / HOUR;
        return hours > 0 && hours <= STORY_MAX_HOURS;
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { storyRadarFiles } = await import("@/lib/weather-stories.server");
    return storyRadarFiles(Date.parse(data.from), Date.parse(data.to));
  });

/** Verejné: zverejnené príbehy od najnovšieho. */
export const listStories = createServerFn({ method: "GET" }).handler(
  async (): Promise<StoryListItem[]> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const { data, error } = await supabase
      .from("weather_stories")
      .select(LIST)
      .eq("status", "published")
      .order("from_at", { ascending: false })
      .limit(100);
    if (error && !missingTable(error)) throw new Error("Príbehy sa nepodarilo načítať.");
    return (data ?? []) as StoryListItem[];
  },
);

/** Verejné: jeden zverejnený príbeh. */
export const getStory = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .object({
        slug: z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .max(120),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<Story | null> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const { data: row, error } = await supabase
      .from("weather_stories")
      .select(`${LIST}, data`)
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();
    if (error && !missingTable(error)) throw new Error("Príbeh sa nepodarilo načítať.");
    return (row as Story | null) ?? null;
  });

/** Administrácia: všetky príbehy vrátane konceptov. */
export const listAllStories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ready: boolean; stories: StoryListItem[] }> => {
    await assertStaff(context);
    const { data, error } = await (context.supabase as unknown as SupabaseClient)
      .from("weather_stories")
      .select(LIST)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error && !missingTable(error)) throw new Error("Príbehy sa nepodarilo načítať.");
    return { ready: !error, stories: (data ?? []) as StoryListItem[] };
  });

export const getStoryForEdit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<Story> => {
    await assertStaff(context);
    const { data: row, error } = await (context.supabase as unknown as SupabaseClient)
      .from("weather_stories")
      .select(`${LIST}, data`)
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) throw new Error("Príbeh sa nepodarilo načítať.");
    return row as Story;
  });

const saveSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(3, "Nadpis je prikrátky.").max(80),
  lead: z.string().trim().max(400),
  status: z.enum(["draft", "published"]),
  image_url: z.string().url().max(2000).nullable(),
  /** zverejnený príbeh ukázať aj vo Flash news */
  flash: z.boolean(),
  data: storyDataSchema,
});

/** Uloží alebo zverejní príbeh. */
export const saveStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => saveSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ id: string; slug: string }> => {
    await assertStaff(context);
    const supabase = context.supabase as unknown as SupabaseClient;
    const values = {
      kind: data.data.kind,
      title: data.title,
      lead: data.lead,
      from_at: data.data.from,
      to_at: data.data.to,
      image_url: data.image_url,
      status: data.status,
      data: data.data,
      updated_at: new Date().toISOString(),
    };
    let row: { id: string; slug: string } | null = null;
    if (data.id) {
      const res = await supabase
        .from("weather_stories")
        .update(values)
        .eq("id", data.id)
        .select("id, slug")
        .maybeSingle();
      if (res.error) throw new Error("Príbeh sa nepodarilo uložiť.");
      row = res.data;
    } else {
      // adresa: nadpis a dátum začiatku, pri zhode s poradovým číslom
      const day = new Intl.DateTimeFormat("sk-SK", {
        timeZone: "Europe/Bratislava",
        day: "numeric",
        month: "numeric",
        year: "numeric",
      })
        .format(new Date(data.data.from))
        .replace(/\D+/g, "-");
      const base = `${slugify(data.title) || "pribeh"}-${day}`;
      for (let n = 1; n <= 20 && !row; n++) {
        const res = await supabase
          .from("weather_stories")
          .insert({ ...values, author_id: context.userId, slug: n > 1 ? `${base}-${n}` : base })
          .select("id, slug")
          .maybeSingle();
        if (res.error && missingTable(res.error))
          throw new Error("V databáze ešte chýba tabuľka príbehov. Treba spustiť migráciu 0034.");
        if (res.error && res.error.code !== "23505")
          throw new Error("Príbeh sa nepodarilo uložiť.");
        row = res.data;
      }
    }
    if (!row) throw new Error("Príbeh sa nepodarilo uložiť.");
    if (data.status === "published" && data.flash) {
      const link = `/pribehy/${row.slug}`;
      const { data: shown } = await supabase
        .from("flash_news")
        .select("id")
        .eq("link", link)
        .eq("is_active", true)
        .limit(1);
      if (!shown?.length)
        await supabase.from("flash_news").insert({
          message: `Príbeh počasia: ${data.title}`,
          severity: "info",
          source: "article",
          country: "SK",
          is_active: true,
          expires_at: new Date(Date.now() + 12 * HOUR).toISOString(),
          link,
          author_id: context.userId,
        });
    }
    return row;
  });

export const deleteStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const supabase = context.supabase as unknown as SupabaseClient;
    const { data: row, error } = await supabase
      .from("weather_stories")
      .delete()
      .eq("id", data.id)
      .select("slug")
      .maybeSingle();
    if (error) throw new Error("Príbeh sa nepodarilo zmazať.");
    if (row) await supabase.from("flash_news").delete().eq("link", `/pribehy/${row.slug}`);
    return { ok: true };
  });
