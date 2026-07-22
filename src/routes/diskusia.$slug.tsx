import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/diskusia/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Diskusia — ${params.slug} — SWS` },
      { name: "description", content: "Komunitná diskusia — Severe Weather Slovakia." },
      { property: "og:title", content: "Diskusia — Severe Weather Slovakia" },
      { property: "og:description", content: "Komunitná diskusia o počasí." },
    ],
  }),
  component: TopicPage,
});

type Topic = { id: string; title: string; slug: string; description: string | null };
type Post = {
  id: string; topic_id: string; user_id: string; content: string; created_at: string;
  author?: string;
};

function TopicPage() {
  const { slug } = useParams({ from: "/diskusia/$slug" });
  const [topic, setTopic] = useState<Topic | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: t } = await supabase.from("discussion_topics").select("*").eq("slug", slug).maybeSingle();
    setTopic((t as Topic) ?? null);
    if (t) {
      const { data: p } = await supabase
        .from("discussion_posts")
        .select("id, topic_id, user_id, content, created_at")
        .eq("topic_id", (t as Topic).id)
        .order("created_at", { ascending: true });
      const rows = (p ?? []) as Post[];
      const ids = Array.from(new Set(rows.map(r => r.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, display_name, username")
          .in("id", ids);
        const map = new Map((profs ?? []).map((x: { id: string; display_name: string | null; username: string | null }) => [x.id, x.display_name || x.username || "Používateľ"]));
        rows.forEach(r => { r.author = map.get(r.user_id) || "Používateľ"; });
      }
      setPosts(rows);
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    load();
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user?.id ?? null));
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || !uid || !topic) return;
    setSubmitting(true);
    const { error } = await supabase.from("discussion_posts").insert({
      topic_id: topic.id, user_id: uid, content: content.trim(),
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    setContent("");
    toast.success("Príspevok pridaný.");
    load();
  }

  async function del(id: string) {
    if (!confirm("Zmazať príspevok?")) return;
    const { error } = await supabase.from("discussion_posts").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    load();
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <Link to="/diskusia" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Späť na diskusiu
      </Link>
      {loading ? (
        <p className="text-sm text-muted-foreground">Načítavam…</p>
      ) : !topic ? (
        <p className="text-sm text-muted-foreground">Téma neexistuje.</p>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{topic.title}</h1>
          {topic.description && <p className="mt-2 text-sm text-muted-foreground">{topic.description}</p>}

          <div className="mt-8 space-y-3">
            {posts.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne príspevky. Buďte prví!</p>}
            {posts.map(p => {
              const author = p.author || "Používateľ";
              return (
                <article key={p.id} className="rounded-xl border border-border bg-card p-4">
                  <header className="mb-2 flex items-center justify-between gap-2">
                    <div className="text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{author}</span>
                      <span> · {new Date(p.created_at).toLocaleString("sk-SK")}</span>
                    </div>
                    {uid === p.user_id && (
                      <button onClick={() => del(p.id)} className="text-muted-foreground hover:text-destructive" title="Zmazať">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </header>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{p.content}</p>
                </article>
              );
            })}
          </div>

          <div className="mt-8">
            {uid ? (
              <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card p-4">
                <Textarea placeholder="Napíšte príspevok…" value={content} onChange={e => setContent(e.target.value)} rows={4} maxLength={5000} required />
                <div className="flex justify-end">
                  <Button type="submit" disabled={submitting || !content.trim()}>
                    {submitting ? "Odosielam…" : "Pridať príspevok"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
                <Link to="/auth" className="text-primary hover:underline">Prihláste sa</Link>, aby ste mohli pridať príspevok.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}