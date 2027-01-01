import type { CountryCode } from "@/lib/countries";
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
import { renderPrecipImage, precipImageFilename } from "@/lib/precip-image";
import { renderPrecipStoryImage } from "@/lib/precip-image-story";
import type { OkresPrecip, PrecipCell } from "@/lib/precip-cells";

/** Admin nástroj: PNG grafika s oblasťami zrážok. */
export default function PrecipImageExport({
  cells,
  okresy,
  frameTime,
  country = "SK",
}: {
  cells: PrecipCell[];
  okresy: OkresPrecip[];
  frameTime: number;
  country?: CountryCode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  useImageSource(frameTime ? () => renderPrecipImage({ cells, okresy, frameTime, country }) : null);

  const generate = async () => {
    setBusy(true);
    try {
      const result = await renderPrecipImage({ cells, okresy, frameTime, country });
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
            <DialogTitle>Zrážky ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s oblasťami zrážok"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={precipImageFilename(country)}
              renderStory={() => renderPrecipStoryImage({ cells, okresy, frameTime, country })}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
