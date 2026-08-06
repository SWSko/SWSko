import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { getForecastById, saveForecast } from "@/lib/forecasts.functions";
import { publishNotification } from "@/lib/notifications.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Loader2Icon, SaveIcon, UploadIcon, XIcon } from "lucide-react";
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
        try {
          await notify({
            data: {
              type: "forecast",
              title: `Nová predpoveď: ${title}`,
              body: content.slice(0, 160),
              url: "/predpovede",
            },
          });
        } catch (notifyErr) {
          console.error(notifyErr);
        }
      }
      navigate({ to: "/admin/predpovede" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba pri ukladaní");
    } finally {
      setSaving(false);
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
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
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
            <Label htmlFor="content">Text predpovede</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={12}
              required
            />
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="pub"
              checked={isPublished}
              onCheckedChange={setIsPublished}
            />
            <Label htmlFor="pub">Publikovať</Label>
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="notify"
              checked={sendNotification}
              onCheckedChange={setSendNotification}
            />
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