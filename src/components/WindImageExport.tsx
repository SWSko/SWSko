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
import { renderWindImage, windImageFilename } from "@/lib/wind-image";
import { renderWindStoryImage } from "@/lib/wind-image-story";
import type { WindGust } from "@/lib/wind.functions";

/** Admin nástroj: PNG grafika s nameranými nárazmi vetra. */
export default function WindImageExport({
  gusts,
  all,
  area = "sk",
}: {
  area?: MapArea;
  gusts: WindGust[];
  /** Živé merania všetkých staníc pre plochu (heat mapu). */
  all?: { lat: number; lon: number; gust: number; name?: string; measuredAt?: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  useImageSource(all?.length ? () => renderWindImage(gusts, all, area) : null);

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderWindImage(gusts, all, area));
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
            <DialogTitle>Nárazy vetra ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions kind="wind" onChange={generate} />
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s nárazmi vetra"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={windImageFilename()}
              renderStory={() => renderWindStoryImage(gusts, all, area)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
