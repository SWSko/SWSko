import { allRows } from "@/lib/all-rows";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isReservedName } from "@/lib/report-input";
import { isStaff } from "@/lib/staff-check";
import { slugify } from "@/lib/supabase-helpers";

export type PublicPost = {
  id: string;
  topic_id: string;
  content: string;
  created_at: string;
  parent_id: string | null;
  author_name: string;
  is_mine: boolean;
};

/**
 * Public read path for discussion posts. The table itself is not readable by
 * anonymous visitors, so account IDs never leave the server; only display
 * names are returned.
 */
export const listTopicPosts = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({ topicId: z.string().uuid(), viewerId: z.string().uuid().nullable().optional() })
      .parse(input),
  )
  .handler(async ({ data }): Promise<PublicPost[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("discussion_posts")
      .select("id, topic_id, user_id, content, created_at, parent_id")
      .eq("topic_id", data.topicId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) {
      console.error("listTopicPosts", error.message);
      throw new Error("Príspevky sa nepodarilo načítať.");
    }

    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    const names = new Map<string, string>();
    if (ids.length) {
      const [{ data: profs }, { data: staff }] = await Promise.all([
        supabaseAdmin.from("profiles").select("id, display_name, username").in("id", ids),
        supabaseAdmin
          .from("user_roles")
          .select("user_id")
          .in("user_id", ids)
          .in("role", ["admin", "moderator"]),
      ]);
      const team = new Set((staff ?? []).map((r) => r.user_id));
      for (const p of profs ?? []) {
        const name = p.display_name?.trim() || p.username?.trim();
        // pod menom webu vystupuje len tím
        names.set(p.id, name && (team.has(p.id) || !isReservedName(name)) ? name : "Používateľ");
      }
    }

    return (rows ?? []).map((r) => ({
      id: r.id,
      topic_id: r.topic_id,
      content: r.content,
      created_at: r.created_at,
      parent_id: r.parent_id,
      author_name: names.get(r.user_id) ?? "Používateľ",
      is_mine: !!data.viewerId && r.user_id === data.viewerId,
    }));
  });

/** Post counts per topic, without exposing the posts table publicly. */
export const listTopicPostCounts = createServerFn({ method: "GET" }).handler(
  async (): Promise<Record<string, number>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const data = await allRows((from, to) =>
      supabaseAdmin.from("discussion_posts").select("topic_id").order("id").range(from, to),
    ).catch((e: unknown) => {
      console.error("listTopicPostCounts", e);
      return [];
    });
    const counts: Record<string, number> = {};
    for (const row of data) counts[row.topic_id] = (counts[row.topic_id] ?? 0) + 1;
    return counts;
  },
);

/** Nová téma. Zapisuje len server, aby platil limit na používateľa. */
export const createTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        title: z
          .string()
          .trim()
          .min(3, "Názov témy musí mať aspoň 3 znaky.")
          .max(120, "Názov témy môže mať najviac 120 znakov."),
        description: z
          .string()
          .trim()
          .max(500, "Popis môže mať najviac 500 znakov.")
          .nullable()
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit(supabaseAdmin, "topic", getRequest(), context.userId);
    const base = slugify(data.title).slice(0, 80) || "tema";
    const slug = `${base}-${Date.now().toString(36)}`;
    const { error } = await supabaseAdmin.from("discussion_topics").insert({
      title: data.title,
      slug,
      description: data.description || null,
      created_by: context.userId,
    });
    if (error) {
      console.error("createTopic", error.message);
      throw new Error("Tému sa nepodarilo vytvoriť. Skús to prosím znova.");
    }
    return { slug };
  });

/** Nový príspevok alebo odpoveď. */
export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        topicId: z.string().uuid(),
        parentId: z.string().uuid().nullable().optional(),
        content: z
          .string()
          .trim()
          .min(1, "Príspevok je prázdny.")
          .max(5000, "Príspevok môže mať najviac 5000 znakov."),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit(supabaseAdmin, "post", getRequest(), context.userId);
    if (data.parentId) {
      const { data: parent } = await supabaseAdmin
        .from("discussion_posts")
        .select("id")
        .eq("id", data.parentId)
        .eq("topic_id", data.topicId)
        .maybeSingle();
      if (!parent) throw new Error("Príspevok, na ktorý odpovedáš, už neexistuje.");
    }
    const { error } = await supabaseAdmin.from("discussion_posts").insert({
      topic_id: data.topicId,
      user_id: context.userId,
      content: data.content,
      parent_id: data.parentId ?? null,
    });
    if (error) {
      console.error("createPost", error.message);
      throw new Error("Príspevok sa nepodarilo odoslať. Skús to prosím znova.");
    }
    return { ok: true as const };
  });

/** Zmaže vlastný príspevok; tím môže zmazať každý. Spolu s ním zmiznú aj odpovede. */
export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const staff = await isStaff(context);
    let query = supabaseAdmin.from("discussion_posts").delete().eq("id", data.id);
    if (!staff) query = query.eq("user_id", context.userId);
    const { data: removed, error } = await query.select("id");
    if (error) {
      console.error("deletePost", error.message);
      throw new Error("Príspevok sa nepodarilo zmazať. Skús to prosím znova.");
    }
    if (!removed?.length) throw new Error("Príspevok už neexistuje alebo ho nemôžeš zmazať.");
    return { ok: true as const };
  });
