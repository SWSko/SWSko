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

/** Obrázok s najvyšším nárazom každej slovenskej stanice za poslednú hodinu. */
export default function WindHourImageExport() {
  const fetchHour = useServerFn(getStationHourGusts);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const generate = async () => {
    setBusy(true);
    try {
      const stations = await fetchHour();
      if (!stations.length) throw new Error("Za poslednú hodinu nemáme merania vetra.");
      setPreview(await renderWindDayImage("", stations, "hour"));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!preview) return;
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(preview.blob);
    a.download = `sws-vietor-hodina-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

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
              Najvyšší náraz každej stanice v km/h. Dole TOP 5 mimo horských staníc.
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img src={preview.dataUrl} alt="Náhľad mapy nárazov vetra" className="w-full rounded-lg border border-border" />
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Zavrieť</Button>
            <Button onClick={download} disabled={!preview}>Stiahnuť PNG</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
