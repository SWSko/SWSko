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
import type { CountryCode } from "@/lib/countries";
import type { Report } from "@/lib/reports.functions";

/** Tlačidlo pri hlásení: vygeneruje a stiahne hlásenie ako obrázok. */
export default function SingleReportImageButton({
  report,
  country = "SK",
  className = "",
}: {
  report: Report;
  country?: CountryCode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [filename, setFilename] = useState("sws-hlasenie.png");

  const generate = async () => {
    setBusy(true);
    try {
      const { renderSingleReportImage, singleReportImageFilename } =
        await import("@/lib/single-report-image");
      setPreview(await renderSingleReportImage(report, country));
      setFilename(singleReportImageFilename(report));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void generate()}
        className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2 font-semibold text-primary hover:bg-accent/40 disabled:opacity-60 ${className}`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ImageDown className="h-3.5 w-3.5" />
        )}
        Obrázok
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Hlásenie ako obrázok</DialogTitle>
            <DialogDescription>
              {report.typ_javu} — {report.lokalita}
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt={`Hlásenie ${report.typ_javu} — ${report.lokalita}`}
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons preview={preview} filename={filename} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
