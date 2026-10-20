import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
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
import { getStationHourGusts } from "@/lib/wind-day.functions";
import { renderWindDayImage } from "@/lib/wind-day-image";
import { renderWindHourStoryImage } from "@/lib/wind-hour-story";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import type { StationDayGust } from "@/lib/wind-day.functions";

/** Obrázok s najvyšším nárazom každej slovenskej stanice za poslednú hodinu. */
export default function WindHourImageExport() {
  const fetchHour = useServerFn(getStationHourGusts);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [stations, setStations] = useState<StationDayGust[]>([]);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      const stations = await fetchHour();
      if (!stations.length) throw new Error("Za poslednú hodinu nemáme merania vetra.");
      setStations(stations);
      setPreview(await renderWindDayImage("", stations, "hour"));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const filename = `sws-vietor-hodina-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;

  return (
    <>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void generate()}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImageDown className="mr-2 h-4 w-4" />}
        Obrázok: nárazy za poslednú hodinu
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nárazy vetra za poslednú hodinu</DialogTitle>
            <DialogDescription>
              Najvyšší náraz každej stanice v km/h. Stiahnuť môžete pre Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img src={preview.dataUrl} alt="Náhľad mapy nárazov vetra" className="w-full rounded-lg border border-border" />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Zavrieť</Button>
            <SocialDownloadButtons preview={preview} filename={filename} renderStory={() => renderWindHourStoryImage(stations)} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
