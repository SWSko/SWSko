import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly } from "@tanstack/react-router";
import { Eraser, Eye, EyeOff, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import WarningsMap from "@/components/WarningsMap";
import {
  EMPTY_DISTRICT_WARNINGS,
  JAVS,
  JAV_ORDER,
  LEVEL_COLORS,
  levelLabels,
  type DistrictWarnings,
  type WarningJav,
  type WarningLevel,
} from "@/lib/district-warnings";
import { getDistrictWarningsAdmin, saveDistrictWarnings } from "@/lib/district-warnings.functions";

export const Route = createFileRoute("/_authenticated/admin/upozornenia")({
  component: AdminWarnings,
  head: () => ({ meta: [{ title: "Upozornenia po okresoch | Administrácia SWS" }] }),
});

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

function AdminWarnings() {
  const load = useServerFn(getDistrictWarningsAdmin);
  const save = useServerFn(saveDistrictWarnings);
  const [w, setW] = useState<DistrictWarnings>(EMPTY_DISTRICT_WARNINGS);
  const [jav, setJav] = useState<WarningJav>("burky");
  const [level, setLevel] = useState<WarningLevel>(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({ queryKey: ["district-warnings-admin"], queryFn: () => load() });
  useEffect(() => {
    if (!data) return;
    setW(data);
    setFrom(toLocalInput(data.valid_from));
    setTo(toLocalInput(data.valid_to));
  }, [data]);

  const layer = w.layers[jav] ?? { labels: JAVS[jav].defaultLabels, districts: {} };
  const labels = levelLabels(jav, layer);

  const setLayer = (next: typeof layer) => setW((p) => ({ ...p, layers: { ...p.layers, [jav]: next } }));

  // Klik na okres: nastaví zvolený stupeň; opätovný klik tým istým stupňom ho zruší.
  const toggle = (okres: string) => {
    const districts = { ...layer.districts };
    if (districts[okres] === level) delete districts[okres];
    else districts[okres] = level;
    setLayer({ ...layer, labels: [...labels] as [string, string, string], districts });
  };

  const persist = async (published: boolean) => {
    setSaving(true);
    try {
      const saved = await save({
        data: { ...w, published, valid_from: fromLocalInput(from), valid_to: fromLocalInput(to) },
      });
      setW(saved);
      toast.success(published ? "Upozornenia sú zverejnené na úvode." : "Uložené ako nezverejnené.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Uloženie zlyhalo.");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const count = Object.keys(layer.districts).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Upozornenia po okresoch</h1>
          <p className="text-sm text-muted-foreground">
            Vyber jav a stupeň, potom klikaj na okresy. Opätovný klik tým istým stupňom okres zruší.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${w.published ? "bg-green-600 text-white" : "bg-muted text-muted-foreground"}`}
        >
          {w.published ? "Zverejnené" : "Nezverejnené"}
        </span>
      </header>

      <div role="group" aria-label="Jav" className="flex flex-wrap gap-2">
        {JAV_ORDER.map((j) => {
          const n = Object.keys(w.layers[j]?.districts ?? {}).length;
          return (
            <button
              key={j}
              type="button"
              aria-pressed={jav === j}
              onClick={() => setJav(j)}
              className={`min-h-11 rounded-full border px-4 font-semibold ${jav === j ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/50"}`}
            >
              {JAVS[j].label}
              {n ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <ClientOnly fallback={<div className="aspect-[2/1] rounded-xl border border-border bg-card/40" />}>
          <WarningsMap districts={layer.districts} onToggle={toggle} />
        </ClientOnly>

        <aside className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">
              Stupeň {JAVS[jav].unit ? `(${JAVS[jav].unit})` : ""}
            </legend>
            {([1, 2, 3] as WarningLevel[]).map((l) => (
              <div key={l} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={level === l}
                  aria-label={`Kresliť stupňom ${l}`}
                  onClick={() => setLevel(l)}
                  className={`h-11 w-11 shrink-0 rounded-lg border-2 text-sm font-bold text-black ${level === l ? "border-foreground" : "border-transparent"}`}
                  style={{ background: LEVEL_COLORS[l] }}
                >
                  {l}
                </button>
                {JAVS[jav].fixedLabels ? (
                  <span className="text-sm">{labels[l - 1]}</span>
                ) : (
                  <Input
                    aria-label={`Popis stupňa ${l}`}
                    value={labels[l - 1]}
                    maxLength={60}
                    onChange={(e) => {
                      const next = [...labels] as [string, string, string];
                      next[l - 1] = e.target.value;
                      setLayer({ ...layer, labels: next });
                    }}
                  />
                )}
              </div>
            ))}
          </fieldset>

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            disabled={!count}
            onClick={() => setLayer({ ...layer, districts: {} })}
          >
            <Eraser className="h-4 w-4" /> Vymazať {JAVS[jav].label.toLowerCase()} ({count})
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="od">Platí od</Label>
              <Input id="od" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="do">Platí do</Label>
              <Input id="do" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="pozn">Poznámka pre návštevníkov</Label>
            <Textarea
              id="pozn"
              rows={3}
              maxLength={400}
              value={w.note}
              onChange={(e) => setW({ ...w, note: e.target.value })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Button type="button" className="gap-2" disabled={saving} onClick={() => persist(true)}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
              Zverejniť na úvode
            </Button>
            <Button type="button" variant="outline" className="gap-2" disabled={saving} onClick={() => persist(false)}>
              {w.published ? <EyeOff className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {w.published ? "Stiahnuť z úvodu" : "Uložiť bez zverejnenia"}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
