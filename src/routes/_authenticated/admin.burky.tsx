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
import StormForecastMap, {
  INTENSITY_LEVELS,
  PROBABILITY_LEVELS,
  intensityColor,
  probabilityColor,
  type DistrictLevels,
} from "@/components/StormForecastMap";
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
  const [brushP, setBrushP] = useState(2);
  const [brushI, setBrushI] = useState(2);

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
    if (form.enabled && !form.image_url && Object.keys(form.districts).length === 0) {
      toast.error("Najprv vyfarbi okresy alebo nahraj mapu.");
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
          districts: form.districts,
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

  const paint = (name: string) => {
    setForm((f) => {
      const districts: DistrictLevels = { ...f.districts };
      const current = districts[name];
      if (brushP === 0) delete districts[name];
      else if (current && current.p === brushP && current.i === brushI) delete districts[name];
      else districts[name] = { p: brushP, i: brushI };
      return { ...f, districts };
    });
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Predpoveď búrok</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Vyklikaj okresy do našej mapy — web ju zobrazí na úvodnej stránke v našom vizuáli aj s
        vysvetlivkami. Nahratý obrázok slúži ako predloha (a použije sa, ak žiadny okres
        nevyfarbíš). Po uplynutí platnosti sa blok skryje automaticky.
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
              label="Predloha (obrázok z Facebooku, voliteľné)"
              value={form.image_url}
              onChange={(url) => setForm((f) => ({ ...f, image_url: url }))}
            />

            <div className="space-y-3">
              <Label>Mapa okresov</Label>
              <div className="flex flex-wrap gap-4">
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">Pravdepodobnosť</div>
                  <div className="flex flex-wrap gap-1">
                    {PROBABILITY_LEVELS.map((l) => (
                      <button
                        key={l.value}
                        type="button"
                        onClick={() => setBrushP(l.value)}
                        className={`rounded-md border px-2.5 py-1 text-xs ${brushP === l.value ? "border-primary" : "border-border"}`}
                      >
                        <span
                          className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-border/60 align-middle"
                          style={{ background: probabilityColor(l.value) }}
                        />
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">Intenzita</div>
                  <div className="flex flex-wrap gap-1">
                    {INTENSITY_LEVELS.map((l) => (
                      <button
                        key={l.value}
                        type="button"
                        onClick={() => setBrushI(l.value)}
                        className={`rounded-md border px-2.5 py-1 text-xs ${brushI === l.value ? "border-primary" : "border-border"}`}
                      >
                        <span
                          className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border-2 align-middle"
                          style={{ borderColor: intensityColor(l.value) }}
                        />
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-border/60 bg-background/40 p-2">
                  <StormForecastMap levels={form.districts} onDistrictClick={paint} />
                  <p className="px-1 pb-1 text-xs text-muted-foreground">
                    Klikni na okres — opätovné kliknutie rovnakou farbou ho vymaže.
                  </p>
                </div>
                {form.image_url && (
                  <div className="rounded-lg border border-border/60 bg-background/40 p-2">
                    <img
                      src={form.image_url}
                      alt="Predloha mapy predpovede búrok"
                      className="h-auto w-full rounded"
                    />
                    <p className="px-1 pb-1 pt-1 text-xs text-muted-foreground">
                      Predloha na porovnanie.
                    </p>
                  </div>
                )}
              </div>

              {Object.keys(form.districts).length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setForm((f) => ({ ...f, districts: {} }))}
                >
                  Vymazať vyfarbenie ({Object.keys(form.districts).length})
                </Button>
              )}
            </div>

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
            {form.image_url || Object.keys(form.districts).length > 0 ? (
              <StormForecastView value={preview} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Náhľad sa zobrazí po vyfarbení okresov alebo nahratí mapy.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}