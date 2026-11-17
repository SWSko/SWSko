import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { forecastImageFilename, renderForecastImage } from "@/lib/forecast-image";
import {
  EMPTY_FORECAST_INPUT,
  FORECAST_ICON_LABELS,
  type ForecastIconKind,
  type ForecastImageInput,
} from "@/lib/forecast-image.types";

const ICON_KINDS = Object.keys(FORECAST_ICON_LABELS) as ForecastIconKind[];

function num(v: string): number | null {
  const n = Number(v.replace(",", "."));
  return v.trim() === "" || Number.isNaN(n) ? null : n;
}

type Draft = { x: number; y: number; kind: ForecastIconKind; from: string; to: string };

/** Admin nástroj: ručné zadanie predpovede a export brandovanej grafiky. */
export default function ForecastComposer() {
  const [form, setForm] = useState<ForecastImageInput>(EMPTY_FORECAST_INPUT);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const runId = useRef(0);

  // živý náhľad – prekresľuje sa po každej zmene (s krátkym oneskorením)
  useEffect(() => {
    const id = ++runId.current;
    const t = setTimeout(() => {
      setBusy(true);
      renderForecastImage(form)
        .then((res) => {
          if (runId.current === id) setPreview(res);
        })
        .catch((e: unknown) => {
          toast.error(e instanceof Error ? e.message : "Náhľad sa nepodarilo vytvoriť.");
        })
        .finally(() => {
          if (runId.current === id) setBusy(false);
        });
    }, 350);
    return () => clearTimeout(t);
  }, [form]);

  const onPreviewClick = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setDraft({ x, y, kind: "jasno", from: "", to: "" });
  };

  const saveDraft = () => {
    if (!draft) return;
    setForm((f) => ({
      ...f,
      icons: [
        ...f.icons,
        {
          id: `p-${Date.now()}`,
          kind: draft.kind,
          x: draft.x,
          y: draft.y,
          temp: num(draft.from),
          tempTo: num(draft.to),
        },
      ],
    }));
    setDraft(null);
  };

  const removeIcon = (id: string) =>
    setForm((f) => ({ ...f, icons: f.icons.filter((i) => i.id !== id) }));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5 rounded-xl border border-border/60 bg-card/50 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fc-title">Nadpis</Label>
            <Input
              id="fc-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Predpoveď na stredu"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fc-date">Dátum platnosti</Label>
            <Input
              id="fc-date"
              type="date"
              value={form.validDate}
              onChange={(e) => setForm((f) => ({ ...f, validDate: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="fc-text">Sprievodný text</Label>
          <Textarea
            id="fc-text"
            rows={3}
            value={form.text}
            onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
            placeholder="Cez deň prevažne polooblačno, popoludní ojedinele búrky…"
          />
          <p className="text-xs text-muted-foreground">
            Text je len sprievodný — teplotu vzduchu a oblačnosť zadávaš kliknutím do mapy v náhľade. Do
            obrázka sa zmestia 3 riadky.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fc-min">Najnižšia teplota (°C)</Label>
            <Input
              id="fc-min"
              inputMode="decimal"
              value={form.tempMin ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, tempMin: num(e.target.value) }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fc-max">Najvyššia teplota (°C)</Label>
            <Input
              id="fc-max"
              inputMode="decimal"
              value={form.tempMax ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, tempMax: num(e.target.value) }))}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="fc-wind">Vietor (km/h)</Label>
            <Input
              id="fc-wind"
              inputMode="decimal"
              value={form.windSpeed ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, windSpeed: num(e.target.value) }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fc-gust">Nárazy (km/h)</Label>
            <Input
              id="fc-gust"
              inputMode="decimal"
              value={form.windGust ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, windGust: num(e.target.value) }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fc-dir">Smer vetra</Label>
            <Input
              id="fc-dir"
              value={form.windDir ?? ""}
              placeholder="SZ"
              onChange={(e) => setForm((f) => ({ ...f, windDir: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-border/60 p-4">
          <div className="text-sm font-semibold">Body na mape</div>
          {form.icons.length ? (
            <ul className="flex flex-wrap gap-2">
              {form.icons.map((i) => (
                <li
                  key={i.id}
                  className="flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1 text-xs"
                >
                  <span>
                    {FORECAST_ICON_LABELS[i.kind]}
                    {typeof i.temp === "number" || typeof i.tempTo === "number"
                      ? ` · ${i.temp ?? i.tempTo}${
                          typeof i.tempTo === "number" && i.tempTo !== i.temp
                            ? ` až ${i.tempTo}`
                            : ""
                        } °C`
                      : ""}
                  </span>
                  <button
                    type="button"
                    aria-label="Odstrániť bod"
                    onClick={() => removeIcon(i.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              Klikni kdekoľvek do mapy v náhľade a zadaj teplotu vzduchu a oblačnosť.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-xl border border-border/60 bg-card/50">
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky predpovede"
              className="w-full cursor-crosshair"
              onClick={onPreviewClick}
            />
          ) : (
            <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
              Pripravujem náhľad…
            </div>
          )}
          {busy ? (
            <div className="absolute right-3 top-3 rounded-full bg-background/80 p-2">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          Tip: klikni priamo do mapy v náhľade — otvorí sa okno na zadanie teplôt a oblačnosti.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <SocialDownloadButtons
            preview={preview}
            filename={forecastImageFilename(form.validDate)}
          />
        </div>
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nový bod na mape</DialogTitle>
            <DialogDescription>
              Zadaj rozmedzie teplôt a oblačnosť pre vybrané miesto.
            </DialogDescription>
          </DialogHeader>
          {draft ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fc-p-from">Teplota od (°C)</Label>
                  <Input
                    id="fc-p-from"
                    inputMode="decimal"
                    value={draft.from}
                    onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fc-p-to">Teplota do (°C)</Label>
                  <Input
                    id="fc-p-to"
                    inputMode="decimal"
                    value={draft.to}
                    onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Oblačnosť / jav</Label>
                <Select
                  value={draft.kind}
                  onValueChange={(v) => setDraft({ ...draft, kind: v as ForecastIconKind })}
                >
                  <SelectTrigger aria-label="Oblačnosť">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_KINDS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {FORECAST_ICON_LABELS[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDraft(null)}>
              Zrušiť
            </Button>
            <Button type="button" onClick={saveDraft}>
              Pridať do mapy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
