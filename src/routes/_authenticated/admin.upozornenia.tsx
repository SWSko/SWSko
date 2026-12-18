import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly } from "@tanstack/react-router";
import { Ban, Bot, Eraser, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react";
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
  levelColors,
  MAX_LEVELS,
  levelLabels,
  STORM_INTENSITY,
  type DistrictWarnings,
  type WarningJav,
  type StormLevel,
  type WarningLevel,
} from "@/lib/district-warnings";
import { getDistrictWarningsAdmin, saveDistrictWarnings } from "@/lib/district-warnings.functions";
import {
  MODEL_WIND_COLORS,
  MODEL_WIND_LABELS,
  classifyOkresy,
  fetchIconEuGusts,
  samplePoints,
  type DistrictFeature,
  type OkresWind,
} from "@/lib/model-wind-warnings";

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
  const [intensity, setIntensity] = useState<StormLevel>(1);
  const qc = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [modelInfo, setModelInfo] = useState<Record<string, OkresWind> | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["district-warnings-admin"],
    queryFn: () => load(),
  });
  useEffect(() => {
    if (!data) return;
    setW(data);
    setFrom(toLocalInput(data.valid_from));
    setTo(toLocalInput(data.valid_to));
  }, [data]);

  const layer = w.layers[jav] ?? { labels: JAVS[jav].defaultLabels, districts: {} };
  const labels = levelLabels(jav, layer);
  const colors = levelColors(jav, layer);

  const setLayer = (next: typeof layer) =>
    setW((p) => ({ ...p, layers: { ...p.layers, [jav]: next } }));

  /** Úprava stupnice (popisy a farby); okresy s odstráneným stupňom sa zrušia. */
  const setScale = (nextLabels: string[], nextColors: string[]) => {
    const districts = Object.fromEntries(
      Object.entries(layer.districts).filter(([, l]) => l <= nextLabels.length),
    );
    setLayer({ ...layer, labels: nextLabels, colors: nextColors, districts });
    if (level > nextLabels.length) setLevel(nextLabels.length);
  };

  const isStorm = jav === "burky";

  // Klik na okres nastaví zvolený stupeň (pri búrkach aj intenzitu);
  // opätovný klik s rovnakým nastavením okres zruší.
  const toggle = (okres: string) => {
    const districts = { ...layer.districts };
    const intens = { ...(layer.intensity ?? {}) };
    const same = districts[okres] === level && (!isStorm || (intens[okres] ?? 1) === intensity);
    // ručná zmena okresu ruší poznámku z modelu (napr. „na horách")
    const notes = { ...(layer.notes ?? {}) };
    delete notes[okres];
    if (same) {
      delete districts[okres];
      delete intens[okres];
    } else {
      districts[okres] = level;
      if (isStorm) intens[okres] = intensity;
    }
    setLayer({
      ...layer,
      labels: [...labels],
      ...(isStorm ? {} : { colors: [...colors] }),
      districts,
      ...(isStorm ? { intensity: intens } : {}),
      ...(Object.keys(notes).length ? { notes } : { notes: undefined }),
    });
  };

  /**
   * Návrh vetra z ICON-EU pre obdobie platnosti (ak nie je vyplnené, najbližších 24 h).
   * Prepíše vrstvu vetra; admin ju skontroluje, upraví a až potom zverejní.
   */
  const fromModel = async () => {
    if (count && !window.confirm("Prepísať označené okresy návrhom z modelu?")) return;
    setModelBusy(true);
    try {
      const start = from ? new Date(from) : new Date();
      const end = to ? new Date(to) : new Date(start.getTime() + 24 * 3600_000);
      if (end <= start) throw new Error("Koniec platnosti musí byť po začiatku.");
      const geo = (await fetch("/data/sk-districts.geojson").then((r) => r.json())) as {
        features: DistrictFeature[];
      };
      const result = classifyOkresy(await fetchIconEuGusts(samplePoints(geo.features), start, end));
      const districts: Record<string, number> = {};
      const notes: Record<string, string> = {};
      for (const [okres, r] of Object.entries(result)) {
        districts[okres] = r.level;
        if (r.note) notes[okres] = r.note;
      }
      setLayer({
        labels: [...MODEL_WIND_LABELS],
        colors: [...MODEL_WIND_COLORS],
        districts,
        ...(Object.keys(notes).length ? { notes } : {}),
      });
      if (!from) setFrom(toLocalInput(start.toISOString()));
      if (!to) setTo(toLocalInput(end.toISOString()));
      setModelInfo(result);
      const n = Object.keys(districts).length;
      toast.success(
        n
          ? `Návrh z ICON-EU: ${n} okresov. Skontroluj ho a potom zverejni.`
          : "ICON-EU v tomto období nepredpovedá nárazy nad 65 km/h.",
      );
    } catch (e) {
      toast.error(
        e instanceof Error
          ? `Model sa nepodarilo načítať: ${e.message}`
          : "Model sa nepodarilo načítať.",
      );
    } finally {
      setModelBusy(false);
    }
  };

  const persist = async (published: boolean) => {
    setSaving(true);
    try {
      const saved = await save({
        data: { ...w, published, valid_from: fromLocalInput(from), valid_to: fromLocalInput(to) },
      });
      setW(saved);
      // Verejná mapa v tomto prehliadači sa obnoví hneď, nie až po 5 minútach.
      await qc.invalidateQueries({ queryKey: ["district-warnings"] });
      toast.success(
        published ? "Upozornenia sú zverejnené na úvode." : "Zverejnenie zrušené, z úvodu zmizli.",
      );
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
        <ClientOnly
          fallback={<div className="aspect-[2/1] rounded-xl border border-border bg-card/40" />}
        >
          <WarningsMap
            jav={jav}
            districts={layer.districts}
            intensity={layer.intensity}
            colors={colors}
            labels={labels}
            notes={layer.notes}
            onToggle={toggle}
          />
        </ClientOnly>

        <aside className="space-y-4">
          {jav === "vietor" ? (
            <div className="space-y-2 rounded-lg border border-border bg-card/40 p-3">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={modelBusy}
                onClick={() => void fromModel()}
              >
                {modelBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bot className="h-4 w-4" />
                )}
                Prevziať z modelu ICON-EU
              </Button>
              <p className="text-xs text-muted-foreground">
                Nárazy za obdobie platnosti (inak najbližších 24 h). Stupeň musí dosiahnuť aspoň ~30
                % bodov okresu (nie jeden bod). Ak ho dosahujú len polohy nad 800 m, okres dostane
                poznámku „na horách". Návrh skontroluj, uprav a až potom zverejni.
              </p>
              {modelInfo && Object.keys(modelInfo).length ? (
                <ul className="max-h-48 space-y-0.5 overflow-auto text-xs">
                  {Object.entries(modelInfo)
                    .sort((a, b) => b[1].maxKmh - a[1].maxKmh)
                    .map(([okres, r]) => (
                      <li key={okres}>
                        <strong>{okres}</strong> – {r.maxKmh} km/h
                        {r.at
                          ? `, ${new Date(r.at).toLocaleString("sk-SK", { weekday: "short", hour: "2-digit", minute: "2-digit" })}`
                          : ""}
                        {r.note ? ` (${r.note})` : ""}
                      </li>
                    ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">
              {isStorm
                ? "Pravdepodobnosť výskytu"
                : `Stupeň${JAVS[jav].unit ? ` (${JAVS[jav].unit})` : ""}`}
            </legend>
            {labels.map((lab, i) => {
              const l: WarningLevel = i + 1;
              return (
                <div key={l} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={level === l}
                    aria-label={`Kresliť stupňom ${l}: ${lab}`}
                    onClick={() => setLevel(l)}
                    className={`h-11 w-11 shrink-0 rounded-lg border-2 text-sm font-bold text-white [text-shadow:0_1px_2px_#000] ${level === l ? "border-foreground ring-2 ring-foreground/40" : "border-transparent"}`}
                    style={{ background: colors[i] }}
                  >
                    {l}
                  </button>
                  {JAVS[jav].fixed ? (
                    <span className="text-sm">{lab}</span>
                  ) : (
                    <>
                      <input
                        type="color"
                        aria-label={`Farba stupňa ${l}`}
                        value={colors[i]}
                        onChange={(e) => {
                          const next = [...colors];
                          next[i] = e.target.value.toUpperCase();
                          setScale(labels, next);
                        }}
                        className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-1"
                      />
                      <Input
                        aria-label={`Hodnota stupňa ${l}`}
                        value={lab}
                        maxLength={60}
                        onChange={(e) => {
                          const next = [...labels];
                          next[i] = e.target.value;
                          setScale(next, colors);
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Odstrániť stupeň ${l}`}
                        disabled={labels.length <= 1}
                        onClick={() =>
                          setScale(
                            labels.filter((_, j) => j !== i),
                            colors.filter((_, j) => j !== i),
                          )
                        }
                        className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
            {!JAVS[jav].fixed && labels.length < MAX_LEVELS ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1"
                onClick={() =>
                  setScale(
                    [...labels, ""],
                    [...colors, JAVS[jav].defaultColors[labels.length] ?? "#94A3B8"],
                  )
                }
              >
                <Plus className="h-4 w-4" /> Pridať stupeň
              </Button>
            ) : null}
            {!JAVS[jav].fixed ? (
              <p className="text-xs text-muted-foreground">
                Farbu zmeníte kliknutím na štvorček vedľa čísla,{" "}
                {JAVS[jav].unit ? `hodnotu (${JAVS[jav].unit})` : "popis stupňa"} prepíšte v poli.
              </p>
            ) : null}
          </fieldset>

          {isStorm ? (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">Intenzita búrok (okraj okresu)</legend>
              {([1, 2, 3] as StormLevel[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={intensity === l}
                  onClick={() => setIntensity(l)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 text-left text-sm ${intensity === l ? "border-foreground bg-accent/50" : "border-border"}`}
                >
                  <span
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 rounded-md bg-muted"
                    style={{ border: `3px solid ${STORM_INTENSITY[l].outline ?? "transparent"}` }}
                  />
                  <span>
                    <strong>{STORM_INTENSITY[l].label}</strong>
                    <span className="block text-xs text-muted-foreground">
                      {STORM_INTENSITY[l].desc}
                    </span>
                  </span>
                </button>
              ))}
            </fieldset>
          ) : null}

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            disabled={!count}
            onClick={() =>
              setLayer({ ...layer, districts: {}, ...(isStorm ? { intensity: {} } : {}) })
            }
          >
            <Eraser className="h-4 w-4" /> Vymazať {JAVS[jav].label.toLowerCase()} ({count})
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="od">Platí od</Label>
              <Input
                id="od"
                type="datetime-local"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="do">Platí do</Label>
              <Input
                id="do"
                type="datetime-local"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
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
              {w.published ? "Uložiť zmeny na úvode" : "Zverejniť na úvode"}
            </Button>
            {w.published ? (
              <Button
                type="button"
                variant="destructive"
                className="h-12 gap-2 text-base"
                disabled={saving}
                onClick={() => persist(false)}
              >
                <Ban className="h-5 w-5" />
                Zrušiť zverejnenie
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={saving}
                onClick={() => persist(false)}
              >
                <Save className="h-4 w-4" />
                Uložiť bez zverejnenia
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
