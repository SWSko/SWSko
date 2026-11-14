import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { customPrecipBands, PRECIP_BANDS, precipBandLabel, type PrecipBand } from "@/lib/precip-bands";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  renderStationPrecipImage,
  stationPrecipImageFilename,
  type PrecipStation,
} from "@/lib/station-precip-image";
import { renderStationPrecipStoryImage } from "@/lib/station-precip-image-story";

/** Stiahnutie grafiky s nameranými úhrnmi zrážok zo staníc. */
export default function StationPrecipImageExport({
  stations,
  hours,
}: {
  stations: PrecipStation[];
  hours: number;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [limits, setLimits] = useState(() => PRECIP_BANDS.slice(0, -1).map((b) => String(b.to)));
  const bands = customPrecipBands(limits.map((v) => v.trim() ? Number(v.replace(",", ".")) : NaN));
  const [preview, setPreview] = useState<{
    dataUrl: string; blob: Blob; bands: PrecipBand[]; stations: PrecipStation[]; hours: number;
  } | null>(null);

  const changeLimits = (next: string[]) => {
    setLimits(next);
    setPreview(null);
  };

  const generate = async () => {
    if (!bands) return;
    setPreview(null);
    setBusy(true);
    try {
      const result = await renderStationPrecipImage(stations, hours, bands);
      setPreview({ ...result, bands, stations, hours });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={busy || !stations.length}
        onClick={() => { setPreview(null); setOpen(true); }}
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
              Úhrn za {hours} h · Facebook (1200 × 1200) / Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <fieldset disabled={busy} className="space-y-3">
            <legend className="mb-2 text-sm font-semibold">Farebná stupnica (mm)</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {limits.map((value, i) => (
                <div key={i} className="space-y-1">
                  <Label htmlFor={`precip-limit-${i}`}>Horná hranica {i + 1} (mm)</Label>
                  <Input id={`precip-limit-${i}`} type="number" min="0" step="any" value={value}
                    aria-invalid={!bands}
                    onChange={(e) => changeLimits(limits.map((v, j) => j === i ? e.target.value : v))} />
                </div>
              ))}
            </div>
            {!bands ? <p role="alert" className="text-sm text-destructive">Hranice musia byť kladné a postupne sa zvyšovať.</p> : (
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {bands.map((b) => <span key={b.from} className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-border" style={{ backgroundColor: b.color }} />
                  {precipBandLabel(b)}
                </span>)}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => changeLimits(PRECIP_BANDS.slice(0, -1).map((b) => String(b.to)))}>Obnoviť pôvodnú stupnicu</Button>
              <Button size="sm" disabled={!bands || busy} onClick={() => void generate()}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImageDown className="mr-2 h-4 w-4" />}
                Vytvoriť náhľad
              </Button>
            </div>
          </fieldset>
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
              filename={stationPrecipImageFilename(preview?.hours ?? hours)}
              renderStory={() => renderStationPrecipStoryImage(preview?.stations ?? stations, preview?.hours ?? hours, preview?.bands ?? PRECIP_BANDS)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
