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
import {
  renderSnowTableImage,
  renderSnowTableStoryImage,
  type SnowTableInput,
} from "@/lib/snow-table-image";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";

/** Tabuľka snehu od ľudí (okresy a nadmorská výška) ako obrázok na stiahnutie. */
export default function SnowTableExport(input: SnowTableInput) {
  const [busy, setBusy] = useState(false);
  // obrázok aj príbeh vznikajú z tých istých údajov, aj keď medzitým pribudne hlásenie
  const [ready, setReady] = useState<{
    input: SnowTableInput;
    preview: { dataUrl: string; blob: Blob };
  } | null>(null);
  const [open, setOpen] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      setReady({ input, preview: await renderSnowTableImage(input) });
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex justify-center">
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void generate()}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Obrázok: tabuľka
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tabuľka snehu — obrázok na stiahnutie</DialogTitle>
            <DialogDescription>
              Najvyšší nahlásený sneh v okresoch podľa nadmorskej výšky. Stiahnuť môžete pre
              Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {ready ? (
            <img
              src={ready.preview.dataUrl}
              alt="Náhľad tabuľky snehu podľa okresov"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={ready?.preview ?? null}
              filename={`sws-sneh-tabulka-${new Date().toLocaleDateString("sv-SE")}.png`}
              renderStory={ready ? () => renderSnowTableStoryImage(ready.input) : undefined}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
