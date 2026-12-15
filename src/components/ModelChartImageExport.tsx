import { useState } from "react";
import { ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  modelChartImageFilename,
  renderModelChartImage,
  type ModelChartImageInput,
} from "@/lib/model-chart-image";

/** Stiahnutie grafu modelov ako brandovanej grafiky (FB 1200 × 1200, IG Story 1080 × 1920). */
export default function ModelChartImageExport({ input }: { input: ModelChartImageInput }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  // vstup v čase vytvorenia náhľadu – Story musí zodpovedať náhľadu
  const [shot, setShot] = useState<ModelChartImageInput>(input);

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderModelChartImage(input, "fb"));
      setShot(input);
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
        disabled={busy || !input.models.length}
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Graf modelov ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky s vybranými modelmi. Stiahnuť môžete vo formáte pre Facebook (1200 ×
              1200) alebo pre Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={modelChartImageFilename(shot.okres, shot.view, shot.rows[0]?.time ?? "")}
              renderStory={() => renderModelChartImage(shot, "story")}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
