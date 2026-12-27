import { createFileRoute, useParams, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getArticleBySlugForEdit, saveArticle, type ArticleDetail } from "@/lib/articles.functions";
import { mapSlots } from "@/lib/ai-article";
import { slugify } from "@/lib/supabase-helpers";
import { publishNotification } from "@/lib/notifications.functions";
import { notifyWithToast } from "@/lib/push-result-toast";
import { PUSH_TITLE_MAX } from "@/lib/push-result";
import { ImageUpload } from "@/components/ImageUpload";
import { ContentEditor } from "@/components/ContentEditor";
import { CategoryPicker } from "@/components/CategoryPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2Icon, SaveIcon, ArrowLeftIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/articles/$slug")({
  component: AdminArticleEditPage,
  head: () => ({
    meta: [
      { title: "Upraviť článok | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia článku." },
    ],
  }),
});

const STATUSES = [
  { value: "draft", label: "Koncept" },
  { value: "published", label: "Publikované" },
  { value: "archived", label: "Archivované" },
];

function AdminArticleEditPage() {
  const { slug } = useParams({ from: "/_authenticated/admin/articles/$slug" });
  const router = useRouter();
  const isNew = slug === "novy";
  const notify = useServerFn(publishNotification);
  const [sendNotification, setSendNotification] = useState(true);

  const fetchArticle = useServerFn(getArticleBySlugForEdit);
  const save = useServerFn(saveArticle);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [form, setForm] = useState<Partial<ArticleDetail>>({
    title: "",
    slug: "",
    perex: "",
    content: "",
    image_url: "",
    images: [],
    category_id: "",
    status: "draft",
    published_at: new Date().toISOString(),
  });
  const [error, setError] = useState<string | null>(null);
  const [mapsState, setMapsState] = useState<"idle" | "busy" | "error">("idle");
  const mapsFor = useRef<string | null>(null);

  // Koncept od AI má v texte miesta pre výškové mapy; nakresliť ich vie len prehliadač.
  const fillMaps = useCallback(
    async (article: Partial<ArticleDetail>) => {
      setMapsState("busy");
      try {
        const { fillArticleMaps } = await import("@/lib/ai-article-maps");
        const maps = await fillArticleMaps(article.content ?? "");
        const withMaps = <T extends Partial<ArticleDetail>>(a: T): T => ({
          ...a,
          content: maps.apply(a.content ?? ""),
          image_url: a.image_url || maps.cover || "",
        });
        setForm(withMaps);
        // uložiť hneď, aby sa pri ďalšom otvorení nekreslili znova
        const filled = withMaps(article);
        await save({
          data: {
            id: article.id,
            title: article.title!,
            slug: article.slug!,
            perex: article.perex ?? "",
            content: filled.content!,
            image_url: filled.image_url ?? "",
            images: article.images ?? [],
            category_id: article.category_id || undefined,
            status: "draft",
          },
        });
        setMapsState("idle");
      } catch (e) {
        console.error("ai article maps", e);
        setMapsState("error");
      }
    },
    [save],
  );

  useEffect(() => {
    if (!isNew) {
      fetchArticle({ data: { slug } })
        .then((article) => {
          if (article) {
            setForm({
              id: article.id,
              title: article.title,
              slug: article.slug,
              perex: article.perex || "",
              content: article.content,
              image_url: article.image_url || "",
              images: article.images ?? [],
              category_id: article.category_id || "",
              status: article.status as "draft" | "published" | "archived",
              published_at: article.published_at || new Date().toISOString(),
            });
            // novinky na webe sa neoznamujú na telefón
            if (article.slug.startsWith("co-je-nove-na-webe")) setSendNotification(false);
            const needsMaps = article.status === "draft" && mapSlots(article.content).length > 0;
            if (needsMaps && mapsFor.current !== article.id) {
              mapsFor.current = article.id;
              void fillMaps(article as Partial<ArticleDetail>);
            }
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [slug, isNew, fetchArticle, fillMaps]);

  useEffect(() => {
    const title = form.title;
    if (title && isNew && !slugTouched) {
      setForm((f) => ({ ...f, slug: slugify(title) }));
    }
  }, [form.title, isNew, slugTouched]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await save({
        data: {
          id: form.id,
          title: form.title!,
          slug: form.slug!,
          perex: form.perex,
          content: form.content!,
          image_url: form.image_url,
          images: form.images ?? [],
          category_id: form.category_id || undefined,
          status: form.status!,
          published_at: form.published_at || undefined,
        },
      });
      if (sendNotification && form.status === "published") {
        await notifyWithToast(() =>
          notify({
            data: {
              type: "article",
              title: `Nová aktualita: ${form.title}`.slice(0, PUSH_TITLE_MAX),
              body: (form.perex || form.content || "").slice(0, 160),
              url: `/aktuality/${form.slug}`,
            },
          }),
        );
      }
      await router.navigate({ to: "/admin/articles" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Button
          variant="ghost"
          asChild
          className="mb-6 text-muted-foreground hover:text-foreground"
        >
          <Link to="/admin/articles" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            Späť na aktuality
          </Link>
        </Button>

        <Card className="border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-2xl text-foreground">
              {isNew ? "Nový článok" : "Upraviť článok"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="title">Nadpis</Label>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    className="bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug</Label>
                  <Input
                    id="slug"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm({ ...form, slug: e.target.value });
                    }}
                    required
                    className="bg-background"
                    pattern="[a-z0-9-]+"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="perex">Perex</Label>
                  <Textarea
                    id="perex"
                    value={form.perex ?? ""}
                    onChange={(e) => setForm({ ...form, perex: e.target.value })}
                    className="bg-background"
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content">Obsah</Label>
                  <ContentEditor
                    value={form.content ?? ""}
                    onChange={(v) => setForm((f) => ({ ...f, content: v }))}
                    required
                    className="bg-background"
                    rows={12}
                  />
                  {mapsState === "busy" && (
                    <p role="status" className="flex items-center gap-2 text-sm text-accent">
                      <Loader2Icon className="h-4 w-4 animate-spin" />
                      Dopĺňam výškové mapy…
                    </p>
                  )}
                  {mapsState === "error" && (
                    <p role="alert" className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="text-destructive">Výškové mapy sa nepodarilo doplniť.</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fillMaps(form)}
                      >
                        Skúsiť znova
                      </Button>
                    </p>
                  )}
                </div>
                <ImageUpload
                  value={form.image_url ?? ""}
                  onChange={(url) => setForm((f) => ({ ...f, image_url: url }))}
                />
                <div className="space-y-3 rounded-lg border border-border p-4">
                  <p className="text-sm font-medium text-foreground">Ďalšie obrázky (galéria)</p>
                  {(form.images ?? []).length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {(form.images ?? []).map((url, i) => (
                        <div key={url + i} className="relative">
                          <img
                            src={url}
                            alt={`Obrázok ${i + 1}`}
                            className="h-28 w-full rounded-md border border-border object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                images: (f.images ?? []).filter((_, idx) => idx !== i),
                              }))
                            }
                            className="absolute right-1 top-1 rounded-md bg-background/80 px-2 py-1 text-xs text-destructive"
                          >
                            Odstrániť
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <ImageUpload
                    id="gallery-image"
                    label="Pridať obrázok do galérie"
                    value=""
                    onChange={(url) => {
                      if (!url) return;
                      setForm((f) => ({ ...f, images: [...(f.images ?? []), url] }));
                    }}
                  />
                </div>
                <CategoryPicker
                  type="article"
                  value={form.category_id ?? ""}
                  onChange={(id) => setForm((f) => ({ ...f, category_id: id }))}
                />
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={sendNotification}
                    onChange={(e) => setSendNotification(e.target.checked)}
                    className="h-4 w-4 rounded border-input accent-primary"
                  />
                  Odoslať upozornenie používateľom
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="status">Stav</Label>
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as "draft" | "published" | "archived",
                        })
                      }
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="published_at">Dátum publikovania</Label>
                    <Input
                      id="published_at"
                      type="datetime-local"
                      value={form.published_at ? form.published_at.slice(0, 16) : ""}
                      onChange={(e) => setForm({ ...form, published_at: e.target.value })}
                      className="bg-background"
                    />
                  </div>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" disabled={saving || mapsState === "busy"}>
                  {saving ? (
                    <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <SaveIcon className="mr-2 h-4 w-4" />
                  )}
                  Uložiť
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
