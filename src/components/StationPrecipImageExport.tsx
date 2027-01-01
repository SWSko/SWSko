import ExportOptions from "@/components/ExportOptions";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getOfficialPrecipRange,
  getPrecipHistoryBounds,
  getStationPrecipRange,
  preparePrecipArchiveHour,
} from "@/lib/station-precip.functions";
import { stationsToReview, type PrecipReview } from "@/lib/precip-check";
import { archiveHours } from "@/lib/shmu-rain-archive";
import {
  bratislavaInput,
  parseBratislavaInput,
  precipRangeLabel,
  PRECIP_STEP_MS,
  validatePrecipRange,
  type PrecipHistoryBounds,
} from "@/lib/precip-range";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  customPrecipBands,
  PRECIP_BANDS,
  precipBandLabel,
  type PrecipBand,
} from "@/lib/precip-bands";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useImageSource } from "@/lib/image-source";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  renderStationPrecipImage,
  stationPrecipImageFilename,
  type PrecipStation,
  type PrecipExportPeriod,
} from "@/lib/station-precip-image";
import { renderStationPrecipStoryImage } from "@/lib/station-precip-image-story";

export type DroppedStation = { name: string; missing: number };

const fmt = (mm: number) => mm.toFixed(1).replace(".", ",");

/** Stiahnutie grafiky s nameranými úhrnmi zrážok zo staníc. */
export default function StationPrecipImageExport({
  stations,
  hours,
  dropped = [],
}: {
  stations: PrecipStation[];
  hours: number;
  /** stanice, ktoré mapa vynechala pre výpadok meraní */
  dropped?: DroppedStation[];
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fetchBounds = useServerFn(getPrecipHistoryBounds);
  const fetchRange = useServerFn(getStationPrecipRange);
  const fetchOfficial = useServerFn(getOfficialPrecipRange);
  const prepareHour = useServerFn(preparePrecipArchiveHour);
  const [progress, setProgress] = useState<string | null>(null);
  const [mode, setMode] = useState<"hours" | "range">("hours");
  const [bounds, setBounds] = useState<PrecipHistoryBounds | null>(null);
  const [boundsError, setBoundsError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [generationError, setGenerationError] = useState<string | null>(null);
  const fromIso = parseBratislavaInput(from),
    toIso = parseBratislavaInput(to);
  const range = fromIso && toIso ? { from: fromIso, to: toIso } : null;
  const rangeError =
    mode === "range"
      ? (boundsError ??
        (!bounds
          ? "Načítavam dostupné obdobie…"
          : !range
            ? "Zadajte platný dátum a čas SR (nejednoznačný čas pri zmene času nie je povolený)."
            : validatePrecipRange(range, bounds)))
      : null;
  const [limits, setLimits] = useState(() => PRECIP_BANDS.slice(0, -1).map((b) => String(b.to)));
  const bands = customPrecipBands(
    limits.map((v) => (v.trim() ? Number(v.replace(",", ".")) : NaN)),
  );
  const [preview, setPreview] = useState<{
    dataUrl: string;
    blob: Blob;
    bands: PrecipBand[];
    stations: PrecipStation[];
    hours: number;
    period?: PrecipExportPeriod;
  } | null>(null);
  // kontrola staníc z posledného náhľadu; ručne vynechané platia do zatvorenia okna
  const [check, setCheck] = useState<{ review: PrecipReview[]; dropped: DroppedStation[] } | null>(
    null,
  );
  const [excluded, setExcluded] = useState<string[]>([]);

  const changeLimits = (next: string[]) => {
    setLimits(next);
    setPreview(null);
  };

  useImageSource(
    stations.length && bands ? () => renderStationPrecipImage(stations, hours, bands) : null,
  );

  const generate = async (skip: string[] = excluded) => {
    if (!bands || rangeError) return;
    setPreview(null);
    setGenerationError(null);
    setBusy(true);
    try {
      let selected: Awaited<ReturnType<typeof fetchRange>> | null = null;
      if (mode === "range" && range) {
        setProgress("Hľadám oficiálny úhrn SHMÚ…");
        selected = await fetchOfficial({ data: range }).catch(() => null);
      }
      if (mode === "range" && range && !selected) {
        const chunks = archiveHours(range);
        for (const [i, hour] of chunks.entries()) {
          setProgress(`Dopĺňam merania SHMÚ: ${i + 1}/${chunks.length}`);
          await prepareHour({ data: { hour } });
        }
        setProgress("Kontrolujem úplnosť meraní…");
        selected = await fetchRange({ data: range });
      }
      const allStations: PrecipStation[] = selected?.stations ?? stations;
      const review = stationsToReview(allStations);
      setCheck({ review, dropped: selected ? selected.dropped : dropped });
      const skipped = review.filter((s) => skip.includes(s.id)).length;
      const selectedStations = skipped
        ? allStations.filter((s) => !skip.includes(s.id) || !review.some((r) => r.id === s.id))
        : allStations;
      const selectedHours = selected
        ? (Date.parse(selected.range.to) - Date.parse(selected.range.from)) / 3_600_000
        : hours;
      const period = selected
        ? {
            range: selected.range,
            note: selected.note + (skipped ? ` · ručne vynechané: ${skipped}` : ""),
          }
        : undefined;
      const result = await renderStationPrecipImage(selectedStations, selectedHours, bands, period);
      setPreview({ ...result, bands, stations: selectedStations, hours: selectedHours, period });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.";
      setGenerationError(message);
      toast.error(message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  // po zmene obdobia či stupnice patrí kontrola k starému náhľadu
  const shownCheck = preview || busy ? check : null;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => {
          setPreview(null);
          setCheck(null);
          setExcluded([]);
          setOpen(true);
          setBounds(null);
          setBoundsError(null);
          setGenerationError(null);
          void fetchBounds()
            .then((available) => {
              setBounds(available);
              setTo(bratislavaInput(available.newest));
              setFrom(
                bratislavaInput(
                  new Date(
                    Math.max(
                      Date.parse(available.oldest) - PRECIP_STEP_MS,
                      Date.parse(available.newest) - hours * 3_600_000,
                    ),
                  ).toISOString(),
                ),
              );
            })
            .catch(() =>
              setBoundsError(
                "Dostupnú históriu sa nepodarilo načítať. Zatvorte okno a skúste znova.",
              ),
            );
        }}
      >
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Stiahnuť obrázok
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Namerané zrážky ako obrázok</DialogTitle>
            <DialogDescription>
              {mode === "range" ? "Úhrn za zvolené obdobie" : `Úhrn za ${hours} h`} · Facebook (1200
              × 1200) / Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions kind="precip" onChange={() => void generate()} />
          <fieldset disabled={busy} className="min-w-0 space-y-3">
            <legend className="mb-2 text-sm font-semibold">Obdobie úhrnu</legend>
            <div role="group" aria-label="Výber obdobia" className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={mode === "hours" ? "default" : "outline"}
                aria-pressed={mode === "hours"}
                onClick={() => {
                  setMode("hours");
                  setPreview(null);
                  setGenerationError(null);
                }}
              >
                Posledných {hours} h
              </Button>
              <Button
                size="sm"
                variant={mode === "range" ? "default" : "outline"}
                aria-pressed={mode === "range"}
                onClick={() => {
                  setMode("range");
                  setPreview(null);
                  setGenerationError(null);
                }}
              >
                Od–Do
              </Button>
            </div>
            {mode === "range" && (
              <>
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor="precip-from">Od (čas SR)</Label>
                    <Input
                      className="min-w-0 max-w-full"
                      id="precip-from"
                      type="datetime-local"
                      step={600}
                      value={from}
                      min={
                        bounds
                          ? bratislavaInput(
                              new Date(Date.parse(bounds.oldest) - PRECIP_STEP_MS).toISOString(),
                            )
                          : undefined
                      }
                      max={bounds ? bratislavaInput(bounds.newest) : undefined}
                      onChange={(e) => {
                        setFrom(e.target.value);
                        setPreview(null);
                        setGenerationError(null);
                      }}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor="precip-to">Do (čas SR)</Label>
                    <Input
                      className="min-w-0 max-w-full"
                      id="precip-to"
                      type="datetime-local"
                      step={600}
                      value={to}
                      max={bounds ? bratislavaInput(bounds.newest) : undefined}
                      onChange={(e) => {
                        setTo(e.target.value);
                        setPreview(null);
                        setGenerationError(null);
                      }}
                    />
                  </div>
                </div>
                {bounds && (
                  <p className="text-sm text-muted-foreground">
                    Dostupné:{" "}
                    {precipRangeLabel({
                      from: new Date(Date.parse(bounds.oldest) - PRECIP_STEP_MS).toISOString(),
                      to: bounds.newest,
                    })}{" "}
                    · pri 1, 3, 6, 12 a 24 h k celej hodine oficiálny úhrn SHMÚ, inak orientačný
                  </p>
                )}
                {rangeError && (
                  <p role="alert" className="text-sm text-destructive">
                    {rangeError}
                  </p>
                )}
              </>
            )}
          </fieldset>
          <fieldset disabled={busy} className="space-y-3">
            <legend className="mb-2 text-sm font-semibold">Farebná stupnica (mm)</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {limits.map((value, i) => (
                <div key={i} className="space-y-1">
                  <Label htmlFor={`precip-limit-${i}`}>Horná hranica {i + 1} (mm)</Label>
                  <Input
                    id={`precip-limit-${i}`}
                    type="number"
                    min="0"
                    step="any"
                    value={value}
                    aria-invalid={!bands}
                    onChange={(e) =>
                      changeLimits(limits.map((v, j) => (j === i ? e.target.value : v)))
                    }
                  />
                </div>
              ))}
            </div>
            {!bands ? (
              <p role="alert" className="text-sm text-destructive">
                Hranice musia byť kladné a postupne sa zvyšovať.
              </p>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {bands.map((b) => (
                  <span key={b.from} className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-sm border border-border"
                      style={{ backgroundColor: b.color }}
                    />
                    {precipBandLabel(b)}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => changeLimits(PRECIP_BANDS.slice(0, -1).map((b) => String(b.to)))}
              >
                Obnoviť pôvodnú stupnicu
              </Button>
              <Button
                size="sm"
                disabled={!bands || busy || !!rangeError || (mode === "hours" && !stations.length)}
                onClick={() => void generate()}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ImageDown className="mr-2 h-4 w-4" />
                )}
                Vytvoriť náhľad
              </Button>
            </div>
          </fieldset>
          {generationError && (
            <p role="alert" className="text-sm text-destructive">
              {generationError}
            </p>
          )}
          {progress && (
            <p role="status" className="text-sm text-muted-foreground">
              {progress}
            </p>
          )}
          {preview?.period && (
            <p className="text-sm text-muted-foreground">
              {precipRangeLabel(preview.period.range)} · {preview.period.note}
            </p>
          )}
          {shownCheck?.dropped.length ? (
            <p className="text-sm text-muted-foreground">
              Vynechané pre výpadok meraní:{" "}
              {shownCheck.dropped.map((s) => `${s.name} (chýba ${s.missing} h)`).join(", ")}
            </p>
          ) : null}
          {shownCheck?.review.length ? (
            <fieldset disabled={busy} className="rounded-lg border border-amber-500/50 p-3 text-sm">
              <legend className="px-1 font-semibold">Na kontrolu</legend>
              <p className="mb-2 text-muted-foreground">
                Výrazne sa líšia od okolia, môže to však byť správne. Odškrtnutú stanicu obrázok
                vynechá.
              </p>
              <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                {shownCheck.review.map((s) => (
                  <label key={s.id} className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-1 accent-sky-500"
                      checked={!excluded.includes(s.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? excluded.filter((id) => id !== s.id)
                          : [...excluded, s.id];
                        setExcluded(next);
                        void generate(next);
                      }}
                    />
                    <span>
                      {s.name}: <strong className="tabular-nums">{fmt(s.mm)} mm</strong>, okolie{" "}
                      {fmt(s.around)} mm
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s nameranými zrážkami"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={stationPrecipImageFilename(preview?.hours ?? hours, preview?.period)}
              renderStory={() =>
                renderStationPrecipStoryImage(
                  preview?.stations ?? stations,
                  preview?.hours ?? hours,
                  preview?.bands ?? PRECIP_BANDS,
                  preview?.period,
                )
              }
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
