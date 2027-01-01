import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImageDown, Loader2, Wind } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getStationDayGusts, getWindDayHour, listWindGustDays } from "@/lib/wind-day.functions";
import { loadWindDay } from "@/lib/wind-window";
import { renderWindDayImage } from "@/lib/wind-day-image";
import { renderWindDayStoryImage } from "@/lib/wind-hour-story";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { toKmh } from "@/lib/wind-constants";

export const Route = createFileRoute("/_authenticated/admin/vietor")({
  component: AdminWindDay,
  head: () => ({
    meta: [
      { title: "Denné nárazy vetra | Administrácia SWS" },
      { name: "description", content: "Export mapy s maximálnymi nárazmi vetra za zvolený deň." },
    ],
  }),
});

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function AdminWindDay() {
  const fetchDays = useServerFn(listWindGustDays);
  const fetchDay = useServerFn(getStationDayGusts);
  const fetchHour = useServerFn(getWindDayHour);
  const [progress, setProgress] = useState("");
  const [day, setDay] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const { data: days } = useQuery({
    queryKey: ["wind-gust-days"],
    queryFn: () => fetchDays(),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!day && days?.length) setDay(days[0]!);
  }, [days, day]);

  const { data: loaded, isLoading } = useQuery({
    queryKey: ["wind-day-gusts", day],
    queryFn: ({ signal }) =>
      loadWindDay({
        day,
        signal,
        onProgress: setProgress,
        hour: (start) => fetchHour({ data: { start } }),
        stored: () => fetchDay({ data: { day } }),
      }),
    enabled: Boolean(day),
    staleTime: 10 * 60_000,
  });
  const stations = loaded?.stations;

  const generate = async () => {
    if (!stations?.length) {
      toast.error("Pre zvolený deň nemáme merania vetra.");
      return;
    }
    setBusy(true);
    try {
      setPreview(await renderWindDayImage(day, stations));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  };

  const renderStory = async () => renderWindDayStoryImage(stations ?? [], day);

  const top = [...(stations ?? [])].sort((a, b) => b.gust - a.gust).slice(0, 10);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Wind className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Denné nárazy vetra</h1>
          <p className="text-sm text-muted-foreground">
            Mapa s maximálnym nárazom každej stanice za zvolený deň.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={day}
          onChange={(e) => setDay(e.target.value)}
          className="rounded-md border border-border bg-card/60 px-3 py-2 text-sm"
        >
          {(days ?? []).map((d) => (
            <option key={d} value={d}>
              {dayLabel(d)}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || isLoading}
          onClick={() => void generate()}
        >
          {busy ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ImageDown className="mr-2 h-4 w-4" />
          )}
          Stiahnuť mapu
        </Button>
      </div>

      <div className="mt-6 rounded-xl border border-border/60 bg-card/50 p-5">
        <div className="text-sm font-semibold">Najsilnejšie nárazy dňa</div>
        {loaded?.gaps ? (
          <p className="mt-2 text-sm text-amber-500">
            Časť meraní sa nenačítala, maximá nemusia byť úplné.
          </p>
        ) : null}
        {isLoading ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {progress || "Načítavam…"}
          </div>
        ) : top.length ? (
          <ul className="mt-3 space-y-1 text-sm">
            {top.map((s) => (
              <li key={s.stationId} className="flex justify-between gap-4">
                <span>{s.name}</span>
                <span className="font-semibold">{toKmh(s.gust)} km/h</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Pre zvolený deň nemáme merania.</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Maximálne nárazy vetra dňa</DialogTitle>
            <DialogDescription>
              Najvyšší náraz každej stanice za zvolený deň v km/h. V husto pokrytých oblastiach
              zobrazujeme len najsilnejšie nárazy, aby ostala mapa čitateľná. Stiahnuť môžete pre
              Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad mapy denných nárazov vetra"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={`sws-vietor-maxima-${day.replaceAll("-", "")}.png`}
              renderStory={renderStory}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
