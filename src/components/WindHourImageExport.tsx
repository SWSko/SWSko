import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { MapAction } from "@/components/MapActions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarDays, ImageDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  getStationDayGusts,
  getStationHourGusts,
  getWindDayHour,
  getWindWindowHour,
  listWindGustDays,
} from "@/lib/wind-day.functions";
import { renderWindDayImage } from "@/lib/wind-day-image";
import {
  renderWindDayStoryImage,
  renderWindHourStoryImage,
  renderWindWindowStoryImage,
} from "@/lib/wind-hour-story";
import { loadWindDay, loadWindWindow, WIND_WINDOWS, type WindWindow } from "@/lib/wind-window";
import { useIsStaff } from "@/hooks/useIsStaff";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import type { StationDayGust } from "@/lib/wind-day.functions";

const GAPS_TEXT = "Časť meraní sa nenačítala, maximá nemusia byť úplné. Skúste to o pár minút.";

/** Obrázky s nárazmi vetra zo slovenských staníc — za poslednú hodinu alebo denné maximá. */
export default function WindHourImageExport() {
  const fetchHour = useServerFn(getStationHourGusts);
  const fetchDays = useServerFn(listWindGustDays);
  const fetchDay = useServerFn(getStationDayGusts);
  const fetchDayHour = useServerFn(getWindDayHour);
  const fetchWindowHour = useServerFn(getWindWindowHour);
  const { isAdmin } = useIsStaff();
  const [range, setRange] = useState<WindWindow | null>(null);
  const [progress, setProgress] = useState("");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const [day, setDay] = useState("");
  const [dayOpen, setDayOpen] = useState(false);
  const [busy, setBusy] = useState<"hour" | "day" | number | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"hour" | "day" | "window">("hour");
  const [dayStations, setDayStations] = useState<StationDayGust[]>([]);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const { data: days } = useQuery({
    queryKey: ["wind-gust-days"],
    queryFn: () => fetchDays(),
    enabled: dayOpen,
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
    const controller = new AbortController();
    abort.current = controller;
    setBusy("day");
    try {
      const { stations, gaps } = await loadWindDay({
        day,
        signal: controller.signal,
        onProgress: setProgress,
        hour: (start) => fetchDayHour({ data: { start } }),
        stored: () => fetchDay({ data: { day } }),
      });
      if (controller.signal.aborted) return;
      if (!stations.length) throw new Error("Pre zvolený deň nemáme merania vetra.");
      if (gaps) toast.warning(GAPS_TEXT);
      setDayStations(stations);
      setMode("day");
      setPreview(await renderWindDayImage(day, stations, "day"));
      if (controller.signal.aborted) return;
      setDayOpen(false);
      setOpen(true);
    } catch (e) {
      if (controller.signal.aborted) return;
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const generateWindow = async (hours: number) => {
    const controller = new AbortController();
    abort.current = controller;
    setBusy(hours);
    try {
      const result = await loadWindWindow({
        hours,
        signal: controller.signal,
        onProgress: setProgress,
        hour: (start, from) => fetchWindowHour({ data: { start, from } }),
      });
      if (!result.stations.length) throw new Error("Za toto obdobie nemáme merania vetra.");
      if (result.gaps) toast.warning(GAPS_TEXT);
      const image = await renderWindDayImage("", result.stations, result.range);
      if (controller.signal.aborted) return;
      setDayStations(result.stations);
      setRange(result.range);
      setMode("window");
      setPreview(image);
      setOpen(true);
    } catch (e) {
      if (controller.signal.aborted) return;
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const filename =
    mode === "window"
      ? `sws-vietor-${range?.hours}h-${stamp}.png`
      : mode === "hour"
        ? `sws-vietor-hodina-${stamp}.png`
        : `sws-vietor-maxima-${day.replaceAll("-", "")}.png`;

  return (
    <>
      <MapAction
        label="Nárazy za poslednú hodinu"
        menuLabel="Obrázok: posledná hodina"
        order={10}
        icon={ImageDown}
        busy={busy === "hour"}
        disabled={busy !== null}
        onSelect={() => void generateHour()}
      />
      {isAdmin
        ? WIND_WINDOWS.map((h) => (
            <MapAction
              key={h}
              label={`Obrázok: ${h} hodín`}
              menuLabel={`Obrázok: posledných ${h} hodín`}
              order={20 + h}
              icon={ImageDown}
              busy={busy === h}
              disabled={busy !== null}
              progress={progress}
              onSelect={() => void generateWindow(h)}
            />
          ))
        : null}
      <MapAction
        label="Obrázok: denné maximá"
        order={80}
        icon={CalendarDays}
        disabled={busy !== null}
        onSelect={() => setDayOpen(true)}
      />
      <Dialog
        open={dayOpen}
        onOpenChange={(next) => {
          if (!next) abort.current?.abort();
          setDayOpen(next);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Denné maximá vetra</DialogTitle>
            <DialogDescription>
              Najvyšší náraz každej stanice za zvolený deň. Príprava môže trvať aj pol minúty.
            </DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Deň
            <select
              value={day}
              disabled={busy !== null}
              onChange={(e) => setDay(e.target.value)}
              className="min-h-11 rounded-md border border-border bg-card px-3 text-base sm:text-sm"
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
          </label>
          <Button
            className="min-h-11"
            disabled={busy !== null || !day}
            onClick={() => void generateDay()}
          >
            {busy === "day" ? <Loader2 className="animate-spin" /> : <ImageDown />}
            Vytvoriť obrázok
          </Button>
          {busy === "day" && progress ? (
            <p role="status" className="text-center text-sm text-muted-foreground">
              {progress}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {mode === "window"
                ? `Nárazy vetra za posledných ${range?.hours} hodín`
                : mode === "hour"
                  ? "Nárazy vetra za poslednú hodinu"
                  : "Maximálne nárazy vetra dňa"}
            </DialogTitle>
            <DialogDescription>
              {mode !== "day"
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
                mode === "window" && range
                  ? renderWindWindowStoryImage(dayStations, range)
                  : mode === "hour"
                    ? renderWindHourStoryImage(await fetchHour())
                    : renderWindDayStoryImage(dayStations, day)
              }
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
