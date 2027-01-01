import ExportOptions from "@/components/ExportOptions";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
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
import { useImageSource } from "@/lib/image-source";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { renderTemperatureImage, temperatureImageFilename } from "@/lib/temperature-image";
import { renderTemperatureStoryImage } from "@/lib/temperature-image-story";
import { useMapArea } from "@/lib/map-area";
import { useNeighborStations } from "@/hooks/useNeighborStations";
import { getSkDailyExtremes, getSkObservations } from "@/lib/observations.functions";
/** PNG grafika s aktuálnymi teplotami a dennými extrémami. */
export default function TemperatureImageExport() {
  const [area] = useMapArea();
  const neighbors = useNeighborStations(area === "region");
  const fetchObs = useServerFn(getSkObservations);
  const fetchExtremes = useServerFn(getSkDailyExtremes);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const { data: stations } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    staleTime: 10 * 60_000,
  });
  const { data: extremes } = useQuery({
    queryKey: ["sk-daily-extremes"],
    queryFn: () => fetchExtremes(),
    staleTime: 5 * 60_000,
  });

  useImageSource(
    stations?.length
      ? () => renderTemperatureImage(stations, extremes ?? null, area, neighbors)
      : null,
  );

  const generate = async () => {
    setBusy(true);
    try {
      setPreview(await renderTemperatureImage(stations ?? [], extremes ?? null, area, neighbors));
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
        disabled={busy || !stations?.length}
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
            <DialogTitle>Teplota vzduchu ako obrázok</DialogTitle>
            <DialogDescription>
              Náhľad grafiky. Stiahnuť môžete vo formáte pre Facebook (1200 × 1200) alebo pre
              Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          <ExportOptions kind="temp" onChange={generate} />
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s aktuálnymi teplotami"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={temperatureImageFilename()}
              renderStory={() =>
                renderTemperatureStoryImage(stations ?? [], extremes ?? null, area, neighbors)
              }
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
