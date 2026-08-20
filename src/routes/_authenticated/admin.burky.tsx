import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ImageUpload } from "@/components/ImageUpload";
import { StormForecastView } from "@/components/StormForecastBanner";
import {
  EMPTY_STORM_FORECAST,
  getStormForecastAdmin,
  saveStormForecast,
  type StormForecast,
} from "@/lib/storm-forecast.functions";

export const Route = createFileRoute("/_authenticated/admin/burky")({
  component: AdminStormForecast,
  head: () => ({
    meta: [
      { title: "Predpoveď búrok | Administrácia SWS" },
      {
        name: "description",
        content: "Nahranie mapy predpovede búrok a jej zobrazenie na úvodnej stránke.",
      },
    ],
  }),
});

/** ISO reťazec -> hodnota pre <input type="datetime-local"> v lokálnom čase. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function AdminStormForecast() {
  const load = useServerFn(getStormForecastAdmin);
  const save = useServerFn(saveStormForecast);
  const [form, setForm] = useState<StormForecast>(EMPTY_STORM_FORECAST);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["storm-forecast-admin"],
    queryFn: () => load(),
  });

  useEffect(() => {
    if (!data) return;
    setForm(data);
    setFrom(toLocalInput(data.valid_from));
    setTo(toLocalInput(data.valid_to));
  }, [data]);

  const submit = async () => {
    if (form.enabled && !form.image_url) {
      toast.error("Najprv nahraj mapu predpovede.");
      return;
    }
    setSaving(true);
    try {
      await save({
        data: {
          enabled: form.enabled,
          image_url: form.image_url,
          valid_from: fromLocalInput(from),
          valid_to: fromLocalInput(to),
          note: form.note,
        },
      });
      toast.success("Uložené.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nepodarilo sa uložiť.");
    } finally {
      setSaving(false);
    }
  };

  const preview: StormForecast = {
    ...form,
    valid_from: fromLocalInput(from),
    valid_to: fromLocalInput(to),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Predpoveď búrok</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Nahraj mapu, ktorú vydávame na sociálne siete. Web ju zobrazí na úvodnej stránke v našom
        vizuáli aj s vysvetlivkami. Po uplynutí platnosti sa blok skryje automaticky.
      </p>

      {isLoading ? (
        <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Načítavam…
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="space-y-5 rounded-xl border border-border bg-card/50 p-5">
            <ImageUpload
              id="storm-map"
              label="Mapa predpovede búrok"
              value={form.image_url}
              onChange={(url) => setForm((f) => ({ ...f, image_url: url }))}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="valid-from">Platí od</Label>
                <Input
                  id="valid-from"
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="valid-to">Platí do</Label>
                <Input
                  id="valid-to"
                  type="datetime-local"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="note">Poznámka (voliteľné)</Label>
              <Textarea
                id="note"
                rows={2}
                maxLength={400}
                placeholder="Napr. najvyššie riziko na západe Slovenska v podvečerných hodinách."
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-background/40 px-4 py-3">
              <div>
                <div className="text-sm font-medium">Zobraziť na úvodnej stránke</div>
                <div className="text-xs text-muted-foreground">
                  Vypnutím sa blok okamžite skryje.
                </div>
              </div>
              <Switch
                checked={form.enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
              />
            </div>

            <Button onClick={submit} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Uložiť
            </Button>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Náhľad
            </h2>
            {form.image_url ? (
              <StormForecastView value={preview} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Náhľad sa zobrazí po nahratí mapy.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}