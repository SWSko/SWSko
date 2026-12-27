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
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import type { Report } from "@/lib/reports.functions";
import type { ReportPeriod } from "@/lib/report-period";
import { renderReportsImage, reportsImageFilename } from "@/lib/report-image";
import { renderReportsStoryImage } from "@/lib/report-image-story";

/** Admin nástroj: vygeneruje PNG prehľad hlásení na zdieľanie (FB). */
export default function ReportsImageExport({
  reports,
  period = 0,
}: {
  reports: Report[];
  period?: ReportPeriod;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      const result = await renderReportsImage(reports, undefined, "SK", period);
      setPreview(result);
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
            <DialogTitle>Prehľad hlásení ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions kind="reports" onChange={generate} simple />
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s prehľadom hlásení"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={reportsImageFilename()}
              renderStory={() => renderReportsStoryImage(reports, "SK", period)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
