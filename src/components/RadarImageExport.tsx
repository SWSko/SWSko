import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import { renderRadarImage, radarImageFilename, type RadarArea } from "@/lib/radar-image";
import { renderRadarStoryImage } from "@/lib/radar-image-story";
import type { RadarProduct } from "@/hooks/useRadarProduct";

/** Stiahnutie aktuálneho radarového snímku ako grafiky. */
export default function RadarImageExport({
  area = "sk",
  product = "cappi2km",
}: {
  area?: RadarArea;
  product?: RadarProduct;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  useImageSource(() => renderRadarImage(undefined, area, product));

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderRadarImage(undefined, area, product));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void generate()}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Stiahnuť obrázok
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Radar ako obrázok</DialogTitle>
            <DialogDescription>
              Najaktuálnejší radarový snímok SHMÚ v jednotnom dizajne SWS.
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad radarovej grafiky"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={radarImageFilename(area)}
              renderStory={() => renderRadarStoryImage(area, product)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
