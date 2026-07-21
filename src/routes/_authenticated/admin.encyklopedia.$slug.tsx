import { createFileRoute, useParams, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getEncyclopediaEntryBySlugForEdit,
  saveEncyclopediaEntry,
} from "@/lib/encyclopedia.functions";
import { listCategories } from "@/lib/categories.functions";
import { slugify } from "@/lib/supabase-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2Icon, SaveIcon, ArrowLeftIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/encyklopedia/$slug")({
  component: AdminEncyclopediaEditPage,
  head: () => ({
    meta: [
      { title: "Upraviť heslo | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia hesla encyklopédie." },
    ],
  }),
});

const STATUSES = [
  { value: "draft", label: "Koncept" },
  { value: "published", label: "Publikované" },
  { value: "archived", label: "Archivované" },
];

type FormState = {
  id?: string;
  title: string;
  slug: string;
  content: string;
  image_url: string;
  category_id: string;
  status: "draft" | "published" | "archived";
  published_at: string;
};

function AdminEncyclopediaEditPage() {
  const { slug } = useParams({ from: "/_authenticated/admin/encyklopedia/$slug" });
  const router = useRouter();
  const isNew = slug === "nove";

  const fetchEntry = useServerFn(getEncyclopediaEntryBySlugForEdit);
  const save = useServerFn(saveEncyclopediaEntry);
  const fetchCategories = useServerFn(listCategories);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);
  const [form, setForm] = useState<FormState>({
    title: "",
    slug: "",
    content: "",
    image_url: "",
    category_id: "",
    status: "draft",
    published_at: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCategories().then((cats) => {
      setCategories(cats.filter((c) => c.type === "encyclopedia" || c.type === "both"));
    });
    if (!isNew) {
      fetchEntry({ data: { slug } })
        .then((entry) => {
          if (entry) {
            setForm({
              id: entry.id,
              title: entry.title,
              slug: entry.slug,
              content: entry.content,
              image_url: entry.image_url || "",
              category_id: entry.category_id || "",
              status: entry.status as "draft" | "published" | "archived",
              published_at: entry.published_at || "",
            });
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [slug, isNew, fetchEntry, fetchCategories]);

  useEffect(() => {
    if (form.title && !form.slug && isNew) {
      setForm((f) => ({ ...f, slug: slugify(f.title) }));
    }
  }, [form.title, form.slug, isNew]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await save({
        data: {
          id: form.id,
          title: form.title,
          slug: form.slug,
          content: form.content,
          image_url: form.image_url || undefined,
          category_id: form.category_id || undefined,
          status: form.status,
          published_at: form.published_at || undefined,
        },
      });
      await router.navigate({ to: "/admin/encyklopedia" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Button variant="ghost" asChild className="mb-6 text-muted-foreground hover:text-foreground">
          <Link to="/admin/encyklopedia" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            Späť na SWSkopédiu
          </Link>
        </Button>

        <Card className="border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-2xl text-foreground">
              {isNew ? "Nové heslo" : "Upraviť heslo"}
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
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    required
                    className="bg-background"
                    pattern="[a-z0-9-]+"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content">Obsah</Label>
                  <Textarea
                    id="content"
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    required
                    className="bg-background"
                    rows={12}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="image_url">URL obrázka</Label>
                  <Input
                    id="image_url"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category_id">Kategória</Label>
                  <select
                    id="category_id"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Bez kategórie</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="status">Stav</Label>
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as FormState["status"] })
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
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : <SaveIcon className="mr-2 h-4 w-4" />}
                  Uložiť heslo
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}