import { createFileRoute, Link, useParams, useLocation } from "@tanstack/react-router";
import { useEffect, useState, useCallback, type ReactElement } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Trash2, Reply, X } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { createPost, deletePost, listTopicPosts } from "@/lib/discussion.functions";
import { replyCount } from "@/lib/discussion-thread";
import { userError } from "@/lib/user-errors";
import { useIsStaff } from "@/hooks/useIsStaff";
import ShareButtons from "@/components/ShareButtons";
import { useT } from "@/i18n";

export const Route = createFileRoute("/diskusia/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Diskusia — ${params.slug} — SWS` },
      { name: "description", content: "Komunitná diskusia — Severe Weather Slovakia." },
      { property: "og:title", content: "Diskusia — Severe Weather Slovakia" },
      { property: "og:description", content: "Komunitná diskusia o počasí." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: `https://swsko.sk/diskusia/${params.slug}` },
    ],
    links: [{ rel: "canonical", href: `https://swsko.sk/diskusia/${params.slug}` }],
  }),
  component: TopicPage,
});

type Topic = { id: string; title: string; slug: string; description: string | null };
type Post = {
  id: string;
  topic_id: string;
  content: string;
  created_at: string;
  parent_id: string | null;
  author_name: string;
  is_mine: boolean;
  author?: string;
};

function TopicPage() {
  const t = useT();
  const { slug } = useParams({ from: "/diskusia/$slug" });
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const [topic, setTopic] = useState<Topic | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [replyTo, setReplyTo] = useState<Post | null>(null);
  const { isStaff } = useIsStaff();
  const sendPost = useServerFn(createPost);
  const removePost = useServerFn(deletePost);

  const fetchTopic = useCallback(async () => {
    const { data: t, error } = await supabase
      .from("discussion_topics")
      .select("id, title, slug, description, created_at")
      .eq("slug", slug)
      .maybeSingle();
    if (error) throw error;
    setTopic((t as Topic) ?? null);
    if (t) {
      const { data: session } = await supabase.auth.getSession();
      const viewerId = session.session?.user?.id ?? null;
      const rows = await listTopicPosts({
        data: { topicId: (t as Topic).id, viewerId },
      });
      setPosts(rows.map((r) => ({ ...r, author: r.author_name })));
    }
  }, [slug]);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      await fetchTopic();
    } catch (err) {
      console.error("diskusia", err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [fetchTopic]);

  useEffect(() => {
    void load();
    supabase.auth
      .getSession()
      .then(({ data }) => setUid(data.session?.user?.id ?? null))
      .catch(() => setUid(null));
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || !uid || !topic) return;
    setSubmitting(true);
    try {
      await sendPost({
        data: { topicId: topic.id, content: content.trim(), parentId: replyTo?.id ?? null },
      });
    } catch (err) {
      toast.error(userError(err, t("page.diskusia.sendError")));
      return;
    } finally {
      setSubmitting(false);
    }
    setContent("");
    setReplyTo(null);
    toast.success(t("page.diskusia.postAdded"));
    void load();
  }

  async function del(id: string) {
    const count = replyCount(posts, id);
    const question = count
      ? t("page.diskusia.deleteWithReplies", { count })
      : t("page.diskusia.deleteConfirm");
    if (!confirm(question)) return;
    try {
      await removePost({ data: { id } });
    } catch (err) {
      toast.error(userError(err, t("page.diskusia.deleteError")));
      return;
    }
    if (replyTo?.id === id) setReplyTo(null);
    void load();
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <Link
        to="/diskusia"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("page.diskusia.back")}
      </Link>
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("page.diskusia.loading")}</p>
      ) : failed ? (
        <div role="alert" className="space-y-3 text-sm text-muted-foreground">
          <p>{t("page.diskusia.loadError")}</p>
          <Button variant="outline" onClick={() => void load()}>
            {t("page.diskusia.retry")}
          </Button>
        </div>
      ) : !topic ? (
        <p className="text-sm text-muted-foreground">{t("page.diskusia.topicNotFound")}</p>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{topic.title}</h1>
          {topic.description && (
            <p className="mt-2 text-sm text-muted-foreground">{topic.description}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {posts.length}{" "}
              {posts.length === 1
                ? t("page.diskusia.post.one")
                : posts.length >= 2 && posts.length <= 4
                  ? t("page.diskusia.post.few")
                  : t("page.diskusia.post.many")}
            </p>
            <ShareButtons url={shareUrl} title={topic.title} variant="compact" />
          </div>

          <div className="mt-8 space-y-3">
            {posts.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("page.diskusia.noPosts")}</p>
            )}
            {(() => {
              const byParent = new Map<string | null, Post[]>();
              posts.forEach((p) => {
                const key = p.parent_id;
                if (!byParent.has(key)) byParent.set(key, []);
                byParent.get(key)!.push(p);
              });
              const renderPost = (p: Post, depth: number): ReactElement => {
                const author = p.author || t("page.diskusia.defaultUser");
                const children = byParent.get(p.id) ?? [];
                return (
                  <div
                    key={p.id}
                    className={depth > 0 ? "ml-4 border-l-2 border-border pl-4 sm:ml-6" : ""}
                  >
                    <article className="rounded-xl border border-border bg-card p-4">
                      <header className="mb-2 flex items-center justify-between gap-2">
                        <div className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">{author}</span>
                          <span> · {new Date(p.created_at).toLocaleString("sk-SK")}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {uid && (
                            <button
                              onClick={() => {
                                setReplyTo(p);
                                document
                                  .getElementById("reply-form")
                                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }}
                              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                              title={t("page.diskusia.reply")}
                            >
                              <Reply className="h-3.5 w-3.5" /> {t("page.diskusia.reply")}
                            </button>
                          )}
                          {(p.is_mine || isStaff) && (
                            <button
                              onClick={() => del(p.id)}
                              className="text-muted-foreground hover:text-destructive"
                              title={t("page.diskusia.delete")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </header>
                      <p className="whitespace-pre-wrap text-sm text-foreground">{p.content}</p>
                    </article>
                    {children.length > 0 && (
                      <div className="mt-3 space-y-3">
                        {children.map((c) => renderPost(c, depth + 1))}
                      </div>
                    )}
                  </div>
                );
              };
              const roots = byParent.get(null) ?? [];
              // include orphaned replies (parent missing) as root
              const knownIds = new Set(posts.map((p) => p.id));
              posts.forEach((p) => {
                if (p.parent_id && !knownIds.has(p.parent_id) && !roots.includes(p)) roots.push(p);
              });
              return <div className="space-y-3">{roots.map((r) => renderPost(r, 0))}</div>;
            })()}
          </div>

          <div id="reply-form" className="mt-8">
            {uid ? (
              <form
                onSubmit={submit}
                className="space-y-3 rounded-xl border border-border bg-card p-4"
              >
                {replyTo && (
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-accent/40 p-3 text-xs">
                    <div className="min-w-0">
                      <div className="mb-1 font-semibold text-foreground">
                        {t("page.diskusia.replyingTo", {
                          author: replyTo.author || t("page.diskusia.defaultUser"),
                        })}
                      </div>
                      <p className="line-clamp-2 text-muted-foreground">{replyTo.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      title={t("page.diskusia.cancelReply")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <Textarea
                  placeholder={t("page.diskusia.postPlaceholder")}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  maxLength={5000}
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" disabled={submitting || !content.trim()}>
                    {submitting
                      ? t("page.diskusia.sending")
                      : replyTo
                        ? t("page.diskusia.sendReply")
                        : t("page.diskusia.addPost")}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
                <Link to="/auth" className="text-primary hover:underline">
                  {t("page.diskusia.signInToPost2")}
                </Link>
                {t("page.diskusia.signInToPostSuffix")}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
