import ExportOptions from "@/components/ExportOptions";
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
import type { MapArea } from "@/lib/map-area";
import { renderLightningImage, lightningImageFilename } from "@/lib/lightning-image";
import { renderLightningStoryImage } from "@/lib/lightning-image-story";
import type { StormCell } from "@/lib/storm-cells";

/** Admin nástroj: PNG grafika s búrkovými bunkami a smerom pohybu. */
export default function LightningImageExport({
  cells,
  strikes,
  windowMinutes,
  area = "sk",
}: {
  area?: MapArea;
  cells: StormCell[];
  strikes: { lat: number; lon: number; time: number }[];
  windowMinutes: number;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  useImageSource(() => renderLightningImage({ cells, strikes, windowMinutes, area }));

  const generate = async () => {
    setBusy(true);
    try {
      const result = await renderLightningImage({ cells, strikes, windowMinutes, area });
      setPreview(result);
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
            <DialogTitle>Búrkové bunky ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions kind="lightning" onChange={generate} simple />
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s búrkovými bunkami"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={lightningImageFilename()}
              renderStory={() => renderLightningStoryImage({ cells, strikes, windowMinutes, area })}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
