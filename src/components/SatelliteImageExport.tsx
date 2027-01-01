import { useState } from "react";
import type { FeatureCollection } from "geojson";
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
import { useImageSource } from "@/lib/image-source";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import type { SatelliteLayerId } from "@/lib/satellite";

type Box = { south: number; west: number; north: number; east: number };

/** Stiahnutie práve zobrazenej družicovej snímky ako grafiky. */
export default function SatelliteImageExport(props: {
  frame: { url: string; time: number } | undefined;
  bounds: Box;
  view: Box;
  country: string;
  countryName: string;
  layerLabel: string;
  layerId: SatelliteLayerId;
  night: boolean;
  districts: FeatureCollection | null;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [filename, setFilename] = useState("sws-druzica.png");

  const render = async (frame: { url: string; time: number }) => {
    const { renderSatelliteImage } = await import("@/lib/satellite-image");
    return renderSatelliteImage({
      imageUrl: frame.url,
      time: frame.time,
      bounds: props.bounds,
      view: props.view,
      countryName: props.countryName,
      layerLabel: props.layerLabel,
      layerId: props.layerId,
      night: props.night,
      districts: props.districts,
    });
  };
  const frame = props.frame;
  useImageSource(frame ? () => render(frame) : null);

  const generate = async () => {
    if (!props.frame) return;
    setBusy(true);
    try {
      const { satelliteImageFilename } = await import("@/lib/satellite-image");
      setPreview(await render(props.frame));
      setFilename(satelliteImageFilename(props.country, props.frame.time));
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
        type="button"
        variant="outline"
        size="sm"
        disabled={busy || !props.frame}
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
            <DialogTitle>Družicová snímka ako obrázok</DialogTitle>
            <DialogDescription>Práve zobrazená snímka a čas z časovej osi.</DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad družicovej grafiky"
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
