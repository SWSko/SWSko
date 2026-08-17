import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { downloadBlob, toStoryImage, withFormatSuffix } from "@/lib/social-image";

/** Sťahovanie grafiky v dvoch formátoch: FB príspevok a IG Story. */
export default function SocialDownloadButtons({
  preview,
  filename,
  renderStory,
}: {
  preview: { dataUrl: string; blob: Blob } | null;
  filename: string;
  /** Natívny Story generátor (1080 × 1920). Bez neho sa FB obrázok len doplní na formát. */
  renderStory?: () => Promise<{ dataUrl: string; blob: Blob }>;
}) {
  const [busy, setBusy] = useState(false);

  const downloadFb = () => {
    if (!preview) return;
    downloadBlob(preview.blob, withFormatSuffix(filename, "fb"));
    toast.success("Obrázok pre Facebook stiahnutý.");
  };

  const downloadStory = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const story = renderStory ? await renderStory() : await toStoryImage(preview.dataUrl);
      downloadBlob(story.blob, withFormatSuffix(filename, "story"));
      toast.success("Obrázok pre Instagram Story stiahnutý.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export zlyhal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button onClick={downloadFb} disabled={!preview}>
        <Download className="mr-2 h-4 w-4" />
        Facebook 1200 × 1200
      </Button>
      <Button variant="secondary" onClick={() => void downloadStory()} disabled={!preview || busy}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Smartphone className="mr-2 h-4 w-4" />
        )}
        IG Story 1080 × 1920
      </Button>
    </>
  );
}
