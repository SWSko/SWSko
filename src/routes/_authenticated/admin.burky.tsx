import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  type ForecastKind,
  type StormForecast,
} from "@/lib/storm-forecast.functions";

export const Route = createFileRoute("/_authenticated/admin/burky")({
  component: AdminStormForecast,
  head: () => ({
    meta: [
      { title: "Predpoveď búrok a snehu | Administrácia SWS" },
      {
        name: "description",
        content: "Nahranie mapy predpovede búrok alebo snehu a jej zobrazenie na úvodnej stránke.",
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

const KINDS: Array<{
  kind: ForecastKind;
  label: string;
  mapLabel: string;
  note: string;
  /** názov mapy v tlačidle a potvrdení, napr. „Uložiť mapu snehu“ */
  what: string;
  /** kľúč verejného dotazu bloku na úvodnej stránke */
  publicKey: string;
}> = [
  {
    kind: "burky",
    label: "⛈️ Búrky",
    what: "mapu búrok",
    publicKey: "storm-forecast",
    mapLabel: "Mapa predpovede búrok",
    note: "Napr. najvyššie riziko na západe Slovenska v podvečerných hodinách.",
  },
  {
    kind: "sneh",
    label: "❄️ Sneh",
    what: "mapu snehu",
    publicKey: "snow-forecast",
    mapLabel: "Mapa predpovede snehu",
    note: "Napr. najviac nového snehu na severe, v horách až 30 cm.",
  },
];

type Status = { icon: string; text: string };

/** Stav uloženej mapy: zverejnená, vypnutá alebo s uplynutou platnosťou. */
function forecastStatus(f: StormForecast | undefined): Status | null {
  if (!f) return null;
  if (!f.enabled || !f.image_url) return { icon: "⚪", text: "vypnutá" };
  if (f.valid_to && new Date(f.valid_to).getTime() < Date.now())
    return { icon: "⏱", text: "platnosť vypršala" };
  return { icon: "🟢", text: "zverejnená" };
}

function useAdminForecast(kind: ForecastKind) {
  const load = useServerFn(getStormForecastAdmin);
  return useQuery({
    queryKey: ["storm-forecast-admin", kind],
    queryFn: () => load({ data: { kind } }),
    // návrat z výberu súboru nesmie prepísať rozpracovaný formulár
    refetchOnWindowFocus: false,
  });
}

function AdminStormForecast() {
  const [kind, setKind] = useState<ForecastKind>("burky");
  const status: Record<ForecastKind, Status | null> = {
    burky: forecastStatus(useAdminForecast("burky").data),
    sneh: forecastStatus(useAdminForecast("sneh").data),
  };
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Predpoveď búrok a snehu</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Nahraj hotovú mapu — web z nej automaticky vyreže Slovensko a zasadí ho do nášho vizuálu. Po
        uplynutí platnosti sa blok skryje automaticky. Každá mapa má na úvode vlastný blok.
      </p>
      <div
        className="mt-5 inline-flex rounded-lg border border-border bg-card/50 p-1"
        role="tablist"
      >
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            role="tab"
            aria-selected={kind === k.kind}
            onClick={() => setKind(k.kind)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${kind === k.kind ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {k.label}
            {status[k.kind] ? (
              <span className="ml-2 text-xs font-normal opacity-80" title={status[k.kind]!.text}>
                {status[k.kind]!.icon} {status[k.kind]!.text}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {/* oba editory ostávajú pripojené – prepnutie záložky nezahodí rozpracovanú mapu */}
      {KINDS.map((k) => (
        <div key={k.kind} hidden={k.kind !== kind}>
          <ForecastEditor kind={k.kind} />
        </div>
      ))}
    </div>
  );
}

function ForecastEditor({ kind }: { kind: ForecastKind }) {
  const meta = KINDS.find((k) => k.kind === kind)!;
  const save = useServerFn(saveStormForecast);
  const queryClient = useQueryClient();
  const [form, setForm] = useState<StormForecast>(EMPTY_STORM_FORECAST);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useAdminForecast(kind);

  useEffect(() => {
    if (!data) return;
    setForm(data);
    setFrom(toLocalInput(data.valid_from));
    setTo(toLocalInput(data.valid_to));
  }, [data]);

  const submit = async () => {
    if (form.enabled && !form.image_url) {
      toast.error("Najprv nahraj mapu.");
      return;
    }
    setSaving(true);
    try {
      await save({
        data: {
          kind,
          cutout: form.cutout,
          enabled: form.enabled,
          image_url: form.image_url,
          valid_from: fromLocalInput(from),
          valid_to: fromLocalInput(to),
          note: form.note,
        },
      });
      toast.success(
        form.enabled
          ? `${meta.mapLabel} je uložená a zverejnená.`
          : `${meta.mapLabel} je uložená (na úvode skrytá).`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["storm-forecast-admin", kind] }),
        queryClient.invalidateQueries({ queryKey: [meta.publicKey] }),
      ]);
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
    <div>
      {isLoading ? (
        <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Načítavam…
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="space-y-5 rounded-xl border border-border bg-card/50 p-5">
            <ImageUpload
              id={`${kind}-map`}
              label={meta.mapLabel}
              value={form.image_url}
              onChange={(url) => setForm((f) => ({ ...f, image_url: url }))}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${kind}-valid-from`}>Platí od</Label>
                <Input
                  id={`${kind}-valid-from`}
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${kind}-valid-to`}>Platí do</Label>
                <Input
                  id={`${kind}-valid-to`}
                  type="datetime-local"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${kind}-note`}>Poznámka (voliteľné)</Label>
              <Textarea
                id={`${kind}-note`}
                rows={2}
                maxLength={400}
                placeholder={meta.note}
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-background/40 px-4 py-3">
              <div>
                <div className="text-sm font-medium">Vyrezať len Slovensko</div>
                <div className="text-xs text-muted-foreground">
                  Ak výrez v náhľade nesedí, vypni – zobrazí sa celý nahratý obrázok.
                </div>
              </div>
              <Switch
                checked={form.cutout}
                onCheckedChange={(v) => setForm((f) => ({ ...f, cutout: v }))}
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
              Uložiť {meta.what}
            </Button>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Náhľad
            </h2>
            {form.image_url ? (
              <StormForecastView value={preview} kind={kind} />
            ) : (
              <p className="text-sm text-muted-foreground">Náhľad sa zobrazí po nahratí mapy.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
