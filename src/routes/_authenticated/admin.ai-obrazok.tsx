import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  Loader2,
  Plus,
  RectangleHorizontal,
  Smartphone,
  Sparkles,
  Square,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_CHART_COLORS,
  AI_CHART_HOURS,
  AI_CHART_KIND_IDS,
  AI_CHART_KINDS,
  AI_CHART_MAX_STATIONS,
  AI_CHART_STAT_IDS,
  AI_CHART_VARIABLE_IDS,
  AI_CHART_VARIABLES,
  defaultStat,
  defaultTitle,
  findStation,
  isStationsKind,
  statLabel,
  type AiChartSpec,
} from "@/lib/ai-chart";
import { loadAiChartData, planAiChart } from "@/lib/ai-chart.functions";
import {
  aiChartFilename,
  hasChartData,
  prepareSeriesChart,
  prepareStationsChart,
  renderAiChart,
  type AiChartFormat,
} from "@/lib/ai-chart-render";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { downloadBlob } from "@/lib/social-image";

export const Route = createFileRoute("/_authenticated/admin/ai-obrazok")({
  component: AdminAiChart,
  head: () => ({
    meta: [
      { title: "AI obrázok z dát | Administrácia SWS" },
      {
        name: "description",
        content: "Grafy a mapy z meraní staníc SHMÚ podľa textového zadania.",
      },
    ],
  }),
});

const EXAMPLES = [
  "Chod teploty na Chopku za posledných 24 hodín",
  "Teplota a zrážky v Bratislave na letisku za 48 h",
  "Najsilnejšie nárazy vetra na Slovensku za 24 h – top 10",
  "Mapa nočných minimálnych teplôt",
  "Úhrn zrážok za 24 h na mape",
  "Porovnaj teplotu Chopok a Lomnický štít, plošný graf",
];

const FORMATS: Array<{ id: AiChartFormat; label: string; Icon: LucideIcon }> = [
  { id: "original", label: "Na šírku", Icon: RectangleHorizontal },
  { id: "fb", label: "FB 1200×1200", Icon: Square },
  { id: "story", label: "Story 1080×1920", Icon: Smartphone },
];

const SELECT =
  "w-full rounded-md border border-border bg-card/60 px-3 py-2 text-sm disabled:opacity-50";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

/** Úprava zadania s dodržaním pravidiel (kombinovaný graf = 1 stanica a 2 veličiny…). */
function patchSpec(spec: AiChartSpec, patch: Partial<AiChartSpec>): AiChartSpec {
  const next = { ...spec, ...patch, options: { ...spec.options, ...patch.options } };
  if (patch.variable && patch.variable !== spec.variable) next.stat = defaultStat(patch.variable);
  if (next.kind === "combo") {
    if (!next.variable2 || next.variable2 === next.variable)
      next.variable2 = next.variable === "rain" ? "temp" : "rain";
    next.stations = next.stations.slice(0, 1);
  } else next.variable2 = null;
  return next;
}

function AdminAiChart() {
  const plan = useServerFn(planAiChart);
  const load = useServerFn(loadAiChartData);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [spec, setSpec] = useState<AiChartSpec | null>(null);
  const [source, setSource] = useState<"ai" | "local">("ai");
  const [titleAuto, setTitleAuto] = useState(true);
  const [format, setFormat] = useState<AiChartFormat>("original");
  const [image, setImage] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [addName, setAddName] = useState("");

  const stationsMode = spec ? isStationsKind(spec.kind) : false;
  // kľúč dát: pri časových grafoch stačia stanice a obdobie, pri mape a rebríčku veličina a štatistika
  const dataKey = spec
    ? stationsMode
      ? {
          kind: "map" as const,
          stations: [],
          variable: spec.variable,
          variable2: null,
          stat: spec.stat,
          hours: spec.hours,
        }
      : {
          kind: "line" as const,
          stations: spec.stations.map((s) => s.id),
          variable: "temp" as const,
          variable2: null,
          stat: "last" as const,
          hours: spec.hours,
        }
    : null;
  const dataQuery = useQuery({
    queryKey: ["ai-chart-data", dataKey],
    queryFn: () => load({ data: dataKey! }),
    enabled: !!dataKey && (stationsMode || dataKey.stations.length > 0),
    staleTime: 5 * 60_000,
  });
  const data = dataQuery.data;

  const draw = useMemo(() => {
    if (!spec || !data?.ok) return null;
    if (data.mode === "stations")
      return stationsMode ? prepareStationsChart(spec, data.values, data.end) : null;
    return stationsMode ? null : prepareSeriesChart(spec, data.rows, data.end);
  }, [spec, data, stationsMode]);

  useEffect(() => {
    if (!draw) return;
    let cancelled = false;
    const id = setTimeout(() => {
      renderAiChart(draw, format)
        .then((r) => !cancelled && setImage(r))
        .catch((e: unknown) =>
          toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť."),
        );
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [draw, format]);

  useEffect(() => {
    if (data && !data.ok) toast.error(data.error);
  }, [data]);

  function update(patch: Partial<AiChartSpec>) {
    if (!spec) return;
    const next = patchSpec(spec, patch);
    if (titleAuto) next.title = defaultTitle(next);
    setSpec(next);
  }

  async function generate(text = prompt) {
    if (text.trim().length < 3) return;
    setBusy(true);
    try {
      const r = await plan({ data: { prompt: text } });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setImage(null);
      setSpec(r.spec);
      setSource(r.source);
      setTitleAuto(true);
      if (r.source === "local")
        toast.message("AI nebola dostupná, zadanie som rozobral jednoduchým spôsobom.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generovanie zlyhalo.");
    } finally {
      setBusy(false);
    }
  }

  function addStation() {
    if (!spec) return;
    const s = findStation(addName);
    if (!s) {
      toast.error("Takú stanicu SHMÚ nepoznám.");
      return;
    }
    if (!spec.stations.some((x) => x.id === s.id))
      update({
        stations: [...spec.stations, { id: s.id, name: s.name }].slice(0, AI_CHART_MAX_STATIONS),
      });
    setAddName("");
  }

  const loading = dataQuery.isFetching;
  const maxStations = spec?.kind === "combo" ? 1 : AI_CHART_MAX_STATIONS;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI obrázok z dát</h1>
          <p className="text-sm text-muted-foreground">
            Napíš, čo chceš vidieť. AI nastaví typ obrázka, stanice, veličinu a obdobie – potom to
            môžeš doladiť nižšie. Hodnoty sú vždy z meraní SHMÚ (najviac 48 h dozadu).
          </p>
        </div>
      </div>

      <form
        className="mt-6 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void generate();
        }}
      >
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Napr. vygeneruj obrázok z chodu teploty na Chopku za posledných 24 hodín"
          rows={3}
          maxLength={500}
          aria-label="Zadanie obrázka"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void generate();
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy || prompt.trim().length < 3}>
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            Generovať
          </Button>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={busy}
              className="rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setPrompt(ex);
                void generate(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {spec && (
        <div className="mt-8 space-y-4">
          <div className="space-y-4 rounded-lg border border-border bg-card/60 p-4 text-sm">
            <p className="text-muted-foreground">
              Nastavenie od {source === "ai" ? "AI" : "jednoduchého rozboru (bez AI)"} – môžeš ho
              zmeniť, obrázok sa prekreslí.
            </p>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Typ obrázka">
              {AI_CHART_KIND_IDS.map((k) => (
                <Button
                  key={k}
                  size="sm"
                  variant={spec.kind === k ? "default" : "outline"}
                  aria-pressed={spec.kind === k}
                  onClick={() => update({ kind: k })}
                >
                  {AI_CHART_KINDS[k]}
                </Button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={spec.kind === "combo" ? "Veličina (ľavá os)" : "Veličina"}>
                <select
                  className={SELECT}
                  value={spec.variable}
                  onChange={(e) => update({ variable: e.target.value as AiChartSpec["variable"] })}
                >
                  {AI_CHART_VARIABLE_IDS.map((v) => (
                    <option key={v} value={v}>
                      {AI_CHART_VARIABLES[v].label}
                    </option>
                  ))}
                </select>
              </Field>
              {spec.kind === "combo" && (
                <Field label="Druhá veličina (pravá os)">
                  <select
                    className={SELECT}
                    value={spec.variable2 ?? ""}
                    onChange={(e) =>
                      update({ variable2: e.target.value as AiChartSpec["variable"] })
                    }
                  >
                    {AI_CHART_VARIABLE_IDS.filter((v) => v !== spec.variable).map((v) => (
                      <option key={v} value={v}>
                        {AI_CHART_VARIABLES[v].label}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {stationsMode && (
                <Field label="Hodnota za obdobie">
                  <select
                    className={SELECT}
                    value={spec.stat}
                    onChange={(e) => update({ stat: e.target.value as AiChartSpec["stat"] })}
                  >
                    {AI_CHART_STAT_IDS.map((s) => (
                      <option key={s} value={s}>
                        {statLabel(s, spec.variable)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Obdobie">
                <select
                  className={SELECT}
                  value={spec.hours}
                  onChange={(e) => update({ hours: Number(e.target.value) })}
                >
                  {[...new Set([...AI_CHART_HOURS, spec.hours])]
                    .sort((a, b) => a - b)
                    .map((h) => (
                      <option key={h} value={h}>
                        posledných {h} h
                      </option>
                    ))}
                </select>
              </Field>
              {spec.kind === "ranking" && (
                <Field label="Počet staníc">
                  <select
                    className={SELECT}
                    value={spec.options.top}
                    onChange={(e) =>
                      update({ options: { ...spec.options, top: Number(e.target.value) } })
                    }
                  >
                    {[5, 10, 15, 20, 25, 30].map((n) => (
                      <option key={n} value={n}>
                        top {n}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            {!stationsMode && (
              <div className="space-y-2">
                <span className="text-xs text-muted-foreground">
                  Stanice (najviac {maxStations})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {spec.stations.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-3 py-1 text-xs"
                    >
                      {s.name}
                      <button
                        type="button"
                        aria-label={`Odobrať ${s.name}`}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          update({ stations: spec.stations.filter((x) => x.id !== s.id) })
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  {spec.stations.length < maxStations && (
                    <div className="flex items-center gap-1">
                      <Input
                        list="ai-chart-stations"
                        value={addName}
                        onChange={(e) => setAddName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addStation();
                          }
                        }}
                        placeholder="Pridať stanicu"
                        className="h-8 w-48"
                      />
                      <Button size="sm" variant="outline" onClick={addStation} disabled={!addName}>
                        <Plus className="h-4 w-4" />
                      </Button>
                      <datalist id="ai-chart-stations">
                        {SHMU_STATIONS.map((s) => (
                          <option key={s.id} value={s.name} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </div>
                {!spec.stations.length && (
                  <p className="text-amber-500">Pridaj aspoň jednu stanicu.</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {!stationsMode && (
                <label className="flex items-center gap-2">
                  <Switch
                    checked={spec.options.markers}
                    onCheckedChange={(v) => update({ options: { ...spec.options, markers: v } })}
                  />
                  Značky max/min
                </label>
              )}
              {!stationsMode && (
                <label className="flex items-center gap-2">
                  <Switch
                    checked={spec.options.values}
                    onCheckedChange={(v) => update({ options: { ...spec.options, values: v } })}
                  />
                  Čísla nad stĺpcami
                </label>
              )}
              {stationsMode && (
                <label className="flex items-center gap-2">
                  <Switch
                    checked={spec.options.noMountains}
                    onCheckedChange={(v) =>
                      update({ options: { ...spec.options, noMountains: v } })
                    }
                  />
                  Bez horských staníc
                </label>
              )}
              {!stationsMode && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Farba</span>
                  <button
                    type="button"
                    className={`h-6 rounded-full border px-2 text-xs ${spec.options.color === null ? "border-primary" : "border-border"}`}
                    onClick={() => update({ options: { ...spec.options, color: null } })}
                  >
                    auto
                  </button>
                  {AI_CHART_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Farba ${c}`}
                      aria-pressed={spec.options.color === c}
                      className={`h-6 w-6 rounded-full border-2 ${spec.options.color === c ? "border-white" : "border-transparent"}`}
                      style={{ background: c }}
                      onClick={() => update({ options: { ...spec.options, color: c } })}
                    />
                  ))}
                </div>
              )}
            </div>

            <Field label="Nadpis obrázka">
              <div className="flex gap-2">
                <Input
                  value={spec.title}
                  maxLength={120}
                  onChange={(e) => {
                    setTitleAuto(false);
                    setSpec({ ...spec, title: e.target.value });
                  }}
                />
                {!titleAuto && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTitleAuto(true);
                      setSpec({ ...spec, title: defaultTitle(spec) });
                    }}
                  >
                    Automaticky
                  </Button>
                )}
              </div>
            </Field>
            {draw && !hasChartData(draw) && (
              <p className="text-amber-500">Za toto obdobie nie sú merania tejto veličiny.</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Formát obrázka">
            {FORMATS.map(({ id, label, Icon }) => (
              <Button
                key={id}
                size="sm"
                variant={format === id ? "default" : "outline"}
                aria-pressed={format === id}
                onClick={() => setFormat(id)}
              >
                <Icon className="mr-2 h-4 w-4 shrink-0" />
                {label}
              </Button>
            ))}
            <Button
              size="sm"
              className="ml-auto"
              disabled={!image || !draw || loading}
              onClick={() =>
                image &&
                data?.ok &&
                downloadBlob(image.blob, aiChartFilename(spec, format, data.end))
              }
            >
              <Download className="mr-2 h-4 w-4" />
              Stiahnuť PNG
            </Button>
          </div>
          <div className="relative flex min-h-40 items-center justify-center rounded-lg border border-border bg-black/20 p-2">
            {image && draw ? (
              <img
                src={image.dataUrl}
                alt={spec.title}
                className={`max-h-[75dvh] max-w-full object-contain ${loading ? "opacity-50" : ""}`}
              />
            ) : (
              <Loader2
                className="h-8 w-8 animate-spin text-primary"
                aria-label="Pripravujem obrázok"
              />
            )}
            {loading && image && (
              <Loader2
                className="absolute h-8 w-8 animate-spin text-primary"
                aria-label="Načítavam merania"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
