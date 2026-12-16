import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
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
import {
  getStationDayGusts,
  getStationHourGusts,
  listWindGustDays,
} from "@/lib/wind-day.functions";
import { renderWindDayImage } from "@/lib/wind-day-image";
import { renderWindDayStoryImage, renderWindHourStoryImage } from "@/lib/wind-hour-story";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import type { StationDayGust } from "@/lib/wind-day.functions";

/** Obrázky s nárazmi vetra zo slovenských staníc — za poslednú hodinu alebo denné maximá. */
export default function WindHourImageExport() {
  const fetchHour = useServerFn(getStationHourGusts);
  const fetchDays = useServerFn(listWindGustDays);
  const fetchDay = useServerFn(getStationDayGusts);
  const [day, setDay] = useState("");
  const [busy, setBusy] = useState<"hour" | "day" | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"hour" | "day">("hour");
  const [dayStations, setDayStations] = useState<StationDayGust[]>([]);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const { data: days } = useQuery({
    queryKey: ["wind-gust-days"],
    queryFn: () => fetchDays(),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!day && days?.length) setDay(days[0]!);
  }, [days, day]);

  const generateHour = async () => {
    setBusy("hour");
    try {
      const stations = await fetchHour();
      if (!stations.length) throw new Error("Za poslednú hodinu nemáme merania vetra.");
      setMode("hour");
      setPreview(await renderWindDayImage("", stations, "hour"));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(null);
    }
  };

  const generateDay = async () => {
    if (!day) return;
    setBusy("day");
    try {
      const stations = await fetchDay({ data: { day } });
      if (!stations.length) throw new Error("Pre zvolený deň nemáme merania vetra.");
      setDayStations(stations);
      setMode("day");
      setPreview(await renderWindDayImage(day, stations, "day"));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(null);
    }
  };

  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const filename =
    mode === "hour"
      ? `sws-vietor-hodina-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`
      : `sws-vietor-maxima-${day.replaceAll("-", "")}.png`;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={busy !== null}
        onClick={() => void generateHour()}
      >
        {busy === "hour" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Obrázok: nárazy za poslednú hodinu
      </Button>
      <select
        value={day}
        onChange={(e) => setDay(e.target.value)}
        className="rounded-md border border-border bg-card/60 px-2 py-1.5 text-sm"
        aria-label="Deň pre dennú mapu nárazov"
      >
        {(days ?? []).map((dd) => (
          <option key={dd} value={dd}>
            {new Intl.DateTimeFormat("sk-SK", {
              day: "numeric",
              month: "numeric",
              year: "numeric",
            }).format(new Date(`${dd}T12:00:00Z`))}
          </option>
        ))}
      </select>
      <Button
        variant="outline"
        size="sm"
        disabled={busy !== null || !day}
        onClick={() => void generateDay()}
      >
        {busy === "day" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <ImageDown className="mr-2 h-4 w-4" />
        )}
        Obrázok: denné maximá
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {mode === "hour" ? "Nárazy vetra za poslednú hodinu" : "Maximálne nárazy vetra dňa"}
            </DialogTitle>
            <DialogDescription>
              {mode === "hour"
                ? "Najvyšší náraz každej stanice v km/h. "
                : "Najvyšší náraz každej stanice za zvolený deň v km/h. "}
              Stiahnuť môžete pre Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad mapy nárazov vetra"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={filename}
              renderStory={async () =>
                mode === "hour"
                  ? renderWindHourStoryImage(await fetchHour())
                  : renderWindDayStoryImage(dayStations, day)
              }
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
