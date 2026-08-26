import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { Switch } from "@/components/ui/switch";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { forecastImageFilename, renderForecastImage } from "@/lib/forecast-image";
import { parseForecastText } from "@/lib/forecast-text-parse";
import {
  EMPTY_FORECAST_INPUT,
  FORECAST_ICON_LABELS,
  type ForecastIconKind,
  type ForecastIconPlacement,
  type ForecastImageInput,
} from "@/lib/forecast-image.types";

const ICON_KINDS = Object.keys(FORECAST_ICON_LABELS) as ForecastIconKind[];

function num(v: string): number | null {
  const n = Number(v.replace(",", "."));
  return v.trim() === "" || Number.isNaN(n) ? null : n;
}

/** Admin nástroj: ručné zadanie predpovede a export brandovanej grafiky. */
export default function ForecastComposer() {
  const [form, setForm] = useState<ForecastImageInput>(EMPTY_FORECAST_INPUT);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(false);
  const [district, setDistrict] = useState(DISTRICT_CENTERS[0]?.name ?? "");
  const [kind, setKind] = useState<ForecastIconKind>("jasno");
  const [iconTemp, setIconTemp] = useState("");
  const [autoFromText, setAutoFromText] = useState(true);
  const runId = useRef(0);

  // z textu automaticky odvodí javy a teploty pre jednotlivé okresy
  useEffect(() => {
    if (!autoFromText) return;
    const parsed = parseForecastText(form.text);
    setForm((f) => {
      const manual = f.icons.filter((i) => !i.auto);
      const taken = new Set(manual.map((i) => i.district));
      return {
        ...f,
        icons: [...manual, ...parsed.icons.filter((i) => !taken.has(i.district))],
        tempMin: parsed.tempMin ?? f.tempMin,
        tempMax: parsed.tempMax ?? f.tempMax,
      };
    });
  }, [form.text, autoFromText]);

  const districts = useMemo(
    () => [...DISTRICT_CENTERS].sort((a, b) => a.name.localeCompare(b.name, "sk")),
    [],
  );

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

  const addIcon = () => {
    if (!district) return;
    const placement: ForecastIconPlacement = {
      id: `${district}-${Date.now()}`,
      kind,
      district,
      temp: num(iconTemp),
    };
    setForm((f) => ({
      ...f,
      icons: [...f.icons.filter((i) => i.district !== district), placement],
    }));
    setIconTemp("");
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
            placeholder="Cez deň prevažne polooblačno, popoludní na strede a východe ojedinele búrky…"
          />
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2">
            <div>
              <div className="text-sm font-medium">Automaticky vyznačiť na mape</div>
              <p className="text-xs text-muted-foreground">
                Z textu odvodí oblačnosť, zrážky aj teploty pre okresy (napr. „na východe búrky,
                na juhu jasno, teploty 24 až 29 °C“).
              </p>
            </div>
            <Switch
              checked={autoFromText}
              onCheckedChange={setAutoFromText}
              aria-label="Automaticky vyznačiť na mape podľa textu"
            />
          </div>
          <p className="text-xs text-muted-foreground">Do obrázka sa zmestia 3 riadky.</p>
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
          <div className="text-sm font-semibold">Ikony počasia na mape</div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,140px)_minmax(0,110px)_auto]">
            <Select value={district} onValueChange={setDistrict}>
              <SelectTrigger aria-label="Okres">
                <SelectValue placeholder="Okres" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {districts.map((d) => (
                  <SelectItem key={d.name} value={d.name}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={kind} onValueChange={(v) => setKind(v as ForecastIconKind)}>
              <SelectTrigger aria-label="Jav">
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
            <Input
              value={iconTemp}
              inputMode="decimal"
              placeholder="°C"
              aria-label="Teplota pri ikone"
              onChange={(e) => setIconTemp(e.target.value)}
            />
            <Button type="button" onClick={addIcon}>
              <Plus className="mr-1 h-4 w-4" />
              Pridať
            </Button>
          </div>

          {form.icons.length ? (
            <ul className="flex flex-wrap gap-2">
              {form.icons.map((i) => (
                <li
                  key={i.id}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
                    i.auto
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/60 bg-background/60"
                  }`}
                >
                  <span>
                    {i.district} · {FORECAST_ICON_LABELS[i.kind]}
                    {typeof i.temp === "number"
                      ? ` · ${i.temp}${typeof i.tempTo === "number" ? `–${i.tempTo}` : ""} °C`
                      : ""}
                    {i.auto ? " · auto" : ""}
                  </span>
                  <button
                    type="button"
                    aria-label={`Odstrániť ${i.district}`}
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
              Zatiaľ žiadne ikony. Vyber okres, jav a prípadne teplotu.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-xl border border-border/60 bg-card/50">
          {preview ? (
            <img src={preview.dataUrl} alt="Náhľad grafiky predpovede" className="w-full" />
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
        <div className="flex flex-wrap justify-end gap-2">
          <SocialDownloadButtons
            preview={preview}
            filename={forecastImageFilename(form.validDate)}
          />
        </div>
      </div>
    </div>
  );
}
