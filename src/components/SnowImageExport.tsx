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
import { renderSnowImage } from "@/lib/snow-image";
import { renderSnowStoryImage } from "@/lib/snow-image-story";
import {
  snowImageEmptyText,
  snowImageFilename,
  type SnowImagePoint,
  type SnowImageSource,
} from "@/lib/snow-image-common";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";

/**
 * Obrázok snehovej pokrývky — náhľad a sťahovanie v dvoch formátoch
 * (Facebook 1200 × 1200, Instagram Story 1080 × 1920).
 * Zdroj bodov je buď hlásenie ľudí, alebo meranie stanice SHMÚ.
 */
export default function SnowImageExport({
  points,
  source = "people",
}: {
  points: SnowImagePoint[];
  source?: SnowImageSource;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    if (!points.length) {
      toast.error(snowImageEmptyText(source));
      return;
    }
    setBusy(true);
    try {
      setPreview(await renderSnowImage(points, source));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void generate()}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Obrázok: snehová pokrývka
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Snehová pokrývka — obrázok na stiahnutie</DialogTitle>
            <DialogDescription>
              {source === "shmu"
                ? "Okresy sú vyfarbené podľa najvyššieho merania stanice SHMÚ, body ukazujú jednotlivé stanice. Stiahnuť môžete pre Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920)."
                : "Okresy sú vyfarbené podľa najvyššej nahlásenej výšky snehu, body ukazujú jednotlivé hlásenia. Stiahnuť môžete pre Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920)."}
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad mapy snehovej pokrývky"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={snowImageFilename(source)}
              renderStory={() => renderSnowStoryImage(points, source)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
