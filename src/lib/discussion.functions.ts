import { allRows } from "@/lib/all-rows";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
      return [];
    }

    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name, username")
        .in("id", ids);
      for (const p of profs ?? []) {
        names.set(p.id, p.display_name?.trim() || p.username?.trim() || "Používateľ");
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
