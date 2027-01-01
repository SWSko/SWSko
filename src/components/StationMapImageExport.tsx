import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useImageSource } from "@/lib/image-source";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import ExportOptions from "@/components/ExportOptions";
import {
  renderStationMapImage,
  renderStationMapStory,
  stationMapFilename,
  type StationImageSpec,
} from "@/lib/station-map-image";

/** Stiahnutie obrázka mapy staníc (FB 1200 × 1200 / IG Story 1080 × 1920). */
export default function StationMapImageExport({
  spec,
  dialogTitle,
}: {
  /** zadanie obrázka; null = údaje ešte nie sú načítané */
  spec: StationImageSpec | null;
  dialogTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [used, setUsed] = useState<StationImageSpec | null>(null);

  useImageSource(spec?.points.length ? () => renderStationMapImage(spec) : null);

  const generate = async () => {
    if (!spec) return;
    setBusy(true);
    try {
      setPreview(await renderStationMapImage(spec));
      setUsed(spec);
      setOpen(true);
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
        disabled={busy || !spec?.points.length}
        onClick={() => void generate()}
      >
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Stiahnuť obrázok
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {spec?.heat ? <ExportOptions kind={spec.heat.kind} onChange={generate} /> : null}
          {preview ? (
            <img
              src={preview.dataUrl}
              alt={`Náhľad grafiky: ${dialogTitle}`}
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={stationMapFilename(used?.filename ?? "sws-mapa")}
              renderStory={() => renderStationMapStory(used ?? spec!)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
