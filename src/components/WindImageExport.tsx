import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Download, ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { renderWindImage, windImageFilename } from "@/lib/wind-image";
import type { WindGust } from "@/lib/wind.functions";

/** Admin nástroj: PNG grafika s nameranými nárazmi vetra. */
export default function WindImageExport({ gusts }: { gusts: WindGust[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderWindImage(gusts));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!preview) return;
    const url = URL.createObjectURL(preview.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = windImageFilename();
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Obrázok stiahnutý.");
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
              Náhľad grafiky pripravenej na zdieľanie (1200 × 1200 px).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s nárazmi vetra"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <Button onClick={download} disabled={!preview}>
              <Download className="mr-2 h-4 w-4" />
              Stiahnuť PNG
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
