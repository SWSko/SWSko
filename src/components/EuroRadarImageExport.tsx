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
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  renderEuroRadarImage,
  euroRadarImageFilename,
  type ViewBounds,
  type EuroMapImageOptions,
} from "@/lib/euro-radar-image";

/** Stiahnutie celoeurópskeho radarového snímku ako grafiky. */
export default function EuroRadarImageExport({ view, options }: { view?: ViewBounds; options?: EuroMapImageOptions }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderEuroRadarImage(view, undefined, options));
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
            <DialogTitle>Radar Európy ako obrázok</DialogTitle>
            <DialogDescription>
              Zvolený výrez, vrstvy a časy z európskej mapy.
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad radarovej grafiky Európy"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons preview={preview} filename={euroRadarImageFilename()} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
