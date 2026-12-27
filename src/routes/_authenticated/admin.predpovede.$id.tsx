import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { getForecastById, saveForecast } from "@/lib/forecasts.functions";
import { publishNotification } from "@/lib/notifications.functions";
import { notifyWithToast } from "@/lib/push-result-toast";
import { PUSH_TITLE_MAX } from "@/lib/push-result";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ContentEditor } from "@/components/ContentEditor";
import { Switch } from "@/components/ui/switch";
import { Loader2Icon, SaveIcon, SparklesIcon, UploadIcon, XIcon } from "lucide-react";
import { generateRegionalForecast } from "@/lib/regional-forecast.functions";
import { modelData } from "@/lib/regional-forecast.models";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/predpovede/$id")({
  component: EditForecastPage,
  head: () => ({
    meta: [{ title: "Editor predpovede | Severe Weather Slovakia" }],
  }),
});

function EditForecastPage() {
  const { id } = Route.useParams();
  const isNew = id === "nova";
  const navigate = useNavigate();
  const fetchById = useServerFn(getForecastById);
  const save = useServerFn(saveForecast);
  const notify = useServerFn(publishNotification);

  const { data: existing, isLoading } = useQuery({
    queryKey: ["admin-forecast", id],
    queryFn: () => fetchById({ data: { id } }),
    enabled: !isNew,
  });

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendNotification, setSendNotification] = useState(isNew);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const generate = useServerFn(generateRegionalForecast);

  useEffect(() => {
    if (existing) {
      setTitle(existing.title ?? "");
      setContent(existing.content ?? "");
      setImageUrl(existing.image_url ?? "");
      setIsPublished(existing.is_published ?? true);
    }
  }, [existing]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("forecast-images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      // 10-year signed URL
      const { data: signed, error: signErr } = await supabase.storage
        .from("forecast-images")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr) throw signErr;
      setImageUrl(signed.signedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nepodarilo sa nahrať obrázok");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await save({
        data: {
          id: isNew ? undefined : id,
          title,
          content,
          image_url: imageUrl || undefined,
          is_published: isPublished,
        },
      });
      if (sendNotification && isPublished) {
        await notifyWithToast(() =>
          notify({
            data: {
              type: "forecast",
              title: `Nová predpoveď: ${title}`.slice(0, PUSH_TITLE_MAX),
              body: content.slice(0, 160),
              url: "/predpovede",
            },
          }),
        );
      }
      navigate({ to: "/admin/predpovede" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba pri ukladaní");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerate() {
    if (content.trim() && !window.confirm("Prepísať súčasný text návrhom?")) return;
    setGenerating(true);
    setError(null);
    try {
      // Dáta modelov sťahujeme z prehliadača — zdieľaná IP servera často narazí na denný limit Open-Meteo.
      let models = null;
      try {
        models = await modelData();
      } catch {
        models = null;
      }
      const res = await generate({ data: { models } });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setContent(res.text);
      setGeneratedAt(res.generatedAt);
      if (!title.trim()) {
        const first = res.text.split("\n")[0]?.trim();
        if (first) setTitle(first.slice(0, 120));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Návrh sa nepodarilo vytvoriť.");
    } finally {
      setGenerating(false);
    }
  }

  if (!isNew && isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-8 text-3xl font-bold text-foreground">
          {isNew ? "Nová predpoveď" : "Upraviť predpoveď"}
        </h1>

        <form onSubmit={handleSave} className="space-y-6">
          <div>
            <Label htmlFor="title">Nadpis</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>

          <div>
            <Label htmlFor="image">Obrázok</Label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-accent">
                {uploading ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <UploadIcon className="h-4 w-4" />
                )}
                {uploading ? "Nahráva sa…" : "Nahrať obrázok"}
                <input
                  id="image"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                  disabled={uploading}
                />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="h-4 w-4" />
                  Odstrániť
                </button>
              )}
            </div>
            {imageUrl && (
              <img
                src={imageUrl}
                alt="Náhľad"
                className="mt-3 max-h-64 rounded-lg border border-border object-cover"
              />
            )}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="content">Text predpovede</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGenerate}
                disabled={generating}
              >
                {generating ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <SparklesIcon className="mr-2 h-4 w-4" />
                )}
                {generating ? "Generujem… (cca 30–60 s)" : "Vygenerovať návrh po oblastiach"}
              </Button>
            </div>
            <ContentEditor
              value={content}
              onChange={setContent}
              rows={generatedAt ? 28 : 12}
              required
            />
            {generatedAt && (
              <p className="mt-1 text-xs text-muted-foreground">
                Návrh z modelov ICON-D2, HARMONIE-AROME, ICON-EU, ECMWF a sondáží (
                {new Date(generatedAt).toLocaleString("sk-SK")}). Pred zverejnením ho skontroluj.
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Switch id="pub" checked={isPublished} onCheckedChange={setIsPublished} />
            <Label htmlFor="pub">Publikovať</Label>
          </div>

          <div className="flex items-center gap-3">
            <Switch id="notify" checked={sendNotification} onCheckedChange={setSendNotification} />
            <Label htmlFor="notify">Odoslať upozornenie používateľom</Label>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SaveIcon className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate({ to: "/admin/predpovede" })}
            >
              Zrušiť
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
