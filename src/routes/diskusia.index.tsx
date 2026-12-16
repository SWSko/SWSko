import { createFileRoute, Link } from "@tanstack/react-router";
import { EmptyState, LoadingState } from "@/components/DataState";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Plus } from "lucide-react";
import { useT } from "@/i18n";
import { toast } from "sonner";
import { listTopicPostCounts } from "@/lib/discussion.functions";

export const Route = createFileRoute("/diskusia/")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/diskusia" },
      { title: "Diskusia — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Diskutujte s komunitou o počasí, búrkach, predpovediach a extrémnych javoch.",
      },
      { property: "og:title", content: "Diskusia — Severe Weather Slovakia" },
      { property: "og:description", content: "Komunitná diskusia o počasí na Slovensku." },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/diskusia" }],
  }),
  component: DiscussionList,
});

type Topic = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  created_at: string;
};

type TopicWithCount = Topic & { postCount: number };

function slugify(s: string) {
  const map: Record<string, string> = {
    á: "a",
    ä: "a",
    č: "c",
    ď: "d",
    é: "e",
    í: "i",
    ĺ: "l",
    ľ: "l",
    ň: "n",
    ó: "o",
    ô: "o",
    ŕ: "r",
    š: "s",
    ť: "t",
    ú: "u",
    ý: "y",
    ž: "z",
  };
  return s
    .toLowerCase()
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function DiscussionList() {
  const t = useT();
  const [topics, setTopics] = useState<TopicWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("discussion_topics")
      .select("id, title, slug, description, created_at")
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as Topic[];
    const counts = await listTopicPostCounts();
    setTopics(rows.map((t) => ({ ...t, postCount: counts[t.id] ?? 0 })));
    setLoading(false);
  }

  useEffect(() => {
    load();
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null));
  }, []);

  async function createTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    const { data: session } = await supabase.auth.getSession();
    const uid = session.session?.user?.id;
    if (!uid) {
      toast.error(t("page.diskusia.mustSignIn"));
      setSubmitting(false);
      return;
    }
    const base = slugify(title) || "tema";
    const slug = `${base}-${Date.now().toString(36)}`;
    const { error } = await supabase.from("discussion_topics").insert({
      title: title.trim(),
      slug,
      description: desc.trim() || null,
      created_by: uid,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("page.diskusia.topicCreated"));
    setTitle("");
    setDesc("");
    setShowForm(false);
    load();
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("page.diskusia.title")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("page.diskusia.subtitle")}
            {!loading && (
              <span className="ml-1">
                · {topics.length}{" "}
                {topics.length === 1
                  ? t("page.diskusia.thread.one")
                  : topics.length >= 2 && topics.length <= 4
                    ? t("page.diskusia.thread.few")
                    : t("page.diskusia.thread.many")}
                {" · "}
                {t("page.diskusia.postsCount", {
                  count: topics.reduce((sum, top) => sum + top.postCount, 0),
                })}
              </span>
            )}
          </p>
        </div>
        {email ? (
          <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
            <Plus className="h-4 w-4" /> {t("page.diskusia.newTopic")}
          </Button>
        ) : (
          <Link to="/auth" className="text-sm text-primary hover:underline">
            {t("page.diskusia.signInToPost")}
          </Link>
        )}
      </div>

      {showForm && email && (
        <form
          onSubmit={createTopic}
          className="mb-8 space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <Input
            placeholder={t("page.diskusia.form.titlePlaceholder")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={120}
          />
          <Textarea
            placeholder={t("page.diskusia.form.descPlaceholder")}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={3}
            maxLength={500}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? t("page.diskusia.form.saving") : t("page.diskusia.form.create")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
              {t("page.diskusia.form.cancel")}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <LoadingState />
      ) : topics.length === 0 ? (
        <EmptyState
          title={t("page.diskusia.empty.title")}
          description={t("page.diskusia.empty.desc")}
        />
      ) : (
        <ul className="space-y-3">
          {topics.map((t2) => (
            <li key={t2.id}>
              <Link
                to="/diskusia/$slug"
                params={{ slug: t2.slug }}
                className="group flex items-start gap-4 rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elegant"
              >
                <div className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-foreground group-hover:text-primary">
                    {t2.title}
                  </h2>
                  {t2.description && (
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                      {t2.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(t2.created_at).toLocaleDateString("sk-SK")} · {t2.postCount}{" "}
                    {t2.postCount === 1
                      ? t("page.diskusia.post.one")
                      : t2.postCount >= 2 && t2.postCount <= 4
                        ? t("page.diskusia.post.few")
                        : t("page.diskusia.post.many")}
                  </p>
                </div>
                <div className="shrink-0 self-center rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-primary">
                  {t2.postCount}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
