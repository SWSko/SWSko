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
  renderStationClimateImage,
  type StationClimateImageInput,
} from "@/lib/station-climate-image";

/** Stiahnutie ročného grafu stanice ako obrázka (príspevok 1200 × 1200, príbeh 1080 × 1920). */
export default function StationClimateImageExport({
  input,
  filename,
}: {
  input: StationClimateImageInput;
  filename: string;
}) {
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<{
    input: StationClimateImageInput;
    filename: string;
    image: { dataUrl: string; blob: Blob };
  } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      setShot({ input, filename, image: await renderStationClimateImage(input, "fb") });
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
      <Dialog open={!!shot} onOpenChange={(open) => !open && setShot(null)}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Graf ako obrázok</DialogTitle>
            <DialogDescription>
              Stiahni si ho ako príspevok alebo na výšku do príbehu.
            </DialogDescription>
          </DialogHeader>
          {shot ? (
            <>
              <img
                src={shot.image.dataUrl}
                alt={`Náhľad: ${shot.input.title}`}
                className="w-full rounded-lg border border-border"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <SocialDownloadButtons
                  preview={shot.image}
                  filename={shot.filename}
                  renderStory={() => renderStationClimateImage(shot.input, "story")}
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
