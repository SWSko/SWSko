import { useState } from "react";
import { Download, ImageDown, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadBlob } from "@/lib/social-image";
import type { DistrictImageDay, DistrictImageFormat } from "@/lib/district-forecast-image";

type Img = { dataUrl: string; blob: Blob };

/** Predpoveď okresu ako obrázok – príspevok 1080×1350 alebo Story 1080×1920, na mobile rovno zdieľať. */
export default function DistrictForecastImageButton({
  okres,
  days,
  shareUrl,
}: {
  okres: string;
  days: DistrictImageDay[];
  shareUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<DistrictImageFormat>("post");
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<Partial<Record<DistrictImageFormat, Img>>>({});

  const render = async (f: DistrictImageFormat) => {
    setFormat(f);
    if (images[f]) return;
    setBusy(true);
    try {
      const { renderDistrictForecastImage } = await import("@/lib/district-forecast-image");
      const img = await renderDistrictForecastImage(okres, days, f);
      setImages((prev) => ({ ...prev, [f]: img }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    setImages({});
    setOpen(true);
    void (async () => {
      setBusy(true);
      try {
        const { renderDistrictForecastImage } = await import("@/lib/district-forecast-image");
        setImages({ post: await renderDistrictForecastImage(okres, days, "post") });
        setFormat("post");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
      } finally {
        setBusy(false);
      }
    })();
  };

  const current = images[format];
  const filename = async () =>
    (await import("@/lib/district-forecast-image")).districtImageFilename(okres, format);

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] });

  const share = async () => {
    if (!current) return;
    const file = new File([current.blob], await filename(), { type: "image/png" });
    try {
      await navigator.share({
        files: [file],
        title: `Predpoveď počasia – okres ${okres}`,
        text: `Predpoveď počasia – okres ${okres} · ${shareUrl}`,
      });
    } catch {
      /* zrušené používateľom */
    }
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={start}>
        <ImageDown className="mr-1.5 h-4 w-4" />
        Obrázok na zdieľanie
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Predpoveď ako obrázok</DialogTitle>
            <DialogDescription>Okres {okres}</DialogDescription>
          </DialogHeader>
          <div className="inline-flex self-start overflow-hidden rounded-full border border-border text-xs font-medium">
            {(
              [
                ["post", "Príspevok 4:5"],
                ["story", "Story 9:16"],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                type="button"
                aria-pressed={format === f}
                onClick={() => void render(f)}
                className={`px-3 py-1.5 ${format === f ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex min-h-48 items-center justify-center">
            {current && !busy ? (
              <img
                src={current.dataUrl}
                alt={`Predpoveď počasia – okres ${okres}`}
                className={`rounded-lg border border-border ${format === "story" ? "max-h-[55dvh] w-auto" : "w-full"}`}
              />
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {canShareFiles ? (
              <Button onClick={() => void share()} disabled={!current || busy}>
                <Share2 className="mr-2 h-4 w-4" />
                Zdieľať
              </Button>
            ) : null}
            <Button
              variant={canShareFiles ? "outline" : "default"}
              disabled={!current || busy}
              onClick={() => void filename().then((n) => current && downloadBlob(current.blob, n))}
            >
              <Download className="mr-2 h-4 w-4" />
              Stiahnuť
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
