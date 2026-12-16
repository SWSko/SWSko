import { useEffect, useState } from "react";
import { Download, Loader2, RectangleHorizontal, Smartphone, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatModelImage,
  type ModelImageFormat,
  type ModelImageMetadata,
} from "@/lib/aladin-export";
import { downloadBlob, withFormatSuffix } from "@/lib/social-image";

type Preview = {
  dataUrl: string;
  blob: Blob;
  filename: string;
  caption: string;
  metadata: ModelImageMetadata;
};
const FORMATS = [
  { id: "original", label: "Pôvodný výrez", Icon: RectangleHorizontal },
  { id: "fb", label: "Facebook 1200 × 1200", Icon: Square },
  { id: "story", label: "Story 1080 × 1920", Icon: Smartphone },
] as const;

export default function AladinImagePreview({
  preview,
  onClose,
}: {
  preview: Preview;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<ModelImageFormat>("original");
  const [image, setImage] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setImage(null);
    setBusy(true);
    formatModelImage(preview.dataUrl, format, preview.metadata)
      .then((result) => {
        if (!cancelled) setImage(result);
      })
      .catch((e: unknown) => {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Export zlyhal.");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [preview, format]);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Náhľad obrázka modelu</DialogTitle>
          <DialogDescription>{preview.caption}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Formát obrázka">
          {FORMATS.map(({ id, label, Icon }) => (
            <Button
              key={id}
              size="sm"
              variant={format === id ? "default" : "outline"}
              aria-pressed={format === id}
              onClick={() => {
                setImage(null);
                setBusy(true);
                setFormat(id);
              }}
              disabled={format === id}
            >
              <Icon className="mr-2 h-4 w-4 shrink-0" />
              {label}
            </Button>
          ))}
        </div>
        <div className="flex min-h-40 items-center justify-center" aria-busy={busy}>
          {image ? (
            <img
              src={image.dataUrl}
              alt="Náhľad obrázka modelu"
              className="max-h-[52dvh] max-w-full object-contain"
            />
          ) : busy ? (
            <Loader2
              className="h-8 w-8 animate-spin text-primary"
              aria-label="Pripravujem náhľad"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Náhľad sa nepodarilo vytvoriť. Zvoľ iný formát.
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Zavrieť
          </Button>
          <Button
            disabled={!image || busy}
            onClick={() => {
              if (!image || busy) return;
              downloadBlob(
                image.blob,
                format === "original"
                  ? preview.filename
                  : withFormatSuffix(preview.filename, format),
              );
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Stiahnuť PNG
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
