import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  Loader2,
  RectangleHorizontal,
  Smartphone,
  Sparkles,
  Square,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AI_CHART_VARIABLES } from "@/lib/ai-chart";
import { planAiChart, type AiChartResult } from "@/lib/ai-chart.functions";
import {
  aiChartFilename,
  hasChartData,
  prepareAiChart,
  renderAiChart,
  type AiChartFormat,
} from "@/lib/ai-chart-render";
import { downloadBlob } from "@/lib/social-image";

export const Route = createFileRoute("/_authenticated/admin/ai-obrazok")({
  component: AdminAiChart,
  head: () => ({
    meta: [
      { title: "AI obrázok z dát | Administrácia SWS" },
      { name: "description", content: "Graf z meraní staníc SHMÚ podľa textového zadania." },
    ],
  }),
});

const EXAMPLES = [
  "Chod teploty na Chopku za posledných 24 hodín",
  "Nárazy vetra na Lomnickom štíte za 12 h",
  "Porovnaj teplotu Chopok a Lomnický štít za 48 h",
  "Zrážky v Bratislave za posledný deň",
];

const FORMATS: Array<{ id: AiChartFormat; label: string; Icon: LucideIcon }> = [
  { id: "original", label: "Na šírku", Icon: RectangleHorizontal },
  { id: "fb", label: "FB 1200×1200", Icon: Square },
  { id: "story", label: "Story 1080×1920", Icon: Smartphone },
];

type Ok = Extract<AiChartResult, { ok: true }>;

function AdminAiChart() {
  const plan = useServerFn(planAiChart);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Ok | null>(null);
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<AiChartFormat>("original");
  const [image, setImage] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const draw = useMemo(
    () =>
      result
        ? prepareAiChart(
            { ...result.spec, title: title.trim() || result.spec.title },
            result.rows,
            result.end,
          )
        : null,
    [result, title],
  );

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
      setResult(r);
      setTitle(r.spec.title);
      if (r.source === "local")
        toast.message("AI nebola dostupná, zadanie som rozobral jednoduchým spôsobom.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generovanie zlyhalo.");
    } finally {
      setBusy(false);
    }
  }

  const spec = result?.spec;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI obrázok z dát</h1>
          <p className="text-sm text-muted-foreground">
            Napíš, čo chceš vidieť. AI vyberie stanice, veličinu a obdobie, hodnoty sú vždy z meraní
            SHMÚ (najviac 48 h dozadu).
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

      {spec && result && draw && (
        <div className="mt-8 space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4 text-sm">
            <p>
              <span className="text-muted-foreground">Pochopil som: </span>
              <strong>{AI_CHART_VARIABLES[spec.variable].label}</strong> ·{" "}
              {spec.stations.map((s) => s.name).join(", ")} · posledných {spec.hours} h
              {result.source === "local" && (
                <span className="text-muted-foreground"> (bez AI)</span>
              )}
            </p>
            {!hasChartData(draw) && (
              <p className="mt-1 text-amber-500">
                Za toto obdobie stanica nemá merania tejto veličiny.
              </p>
            )}
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor="ai-chart-title">
              Nadpis obrázka
            </label>
            <Input
              id="ai-chart-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
            />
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
              disabled={!image}
              onClick={() =>
                image && downloadBlob(image.blob, aiChartFilename(spec, format, result.end))
              }
            >
              <Download className="mr-2 h-4 w-4" />
              Stiahnuť PNG
            </Button>
          </div>
          <div className="flex min-h-40 items-center justify-center rounded-lg border border-border bg-black/20 p-2">
            {image ? (
              <img
                src={image.dataUrl}
                alt={title}
                className="max-h-[75dvh] max-w-full object-contain"
              />
            ) : (
              <Loader2
                className="h-8 w-8 animate-spin text-primary"
                aria-label="Pripravujem obrázok"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
