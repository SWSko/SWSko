import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Film, Loader2 } from "lucide-react";
import { useIsStaff } from "@/hooks/useIsStaff";
import { useMapArea } from "@/lib/map-area";
import { getMapVideoBounds, getMapVideoChunk } from "@/lib/map-video.functions";
import { bratislavaInput, parseBratislavaInput, precipRangeLabel } from "@/lib/precip-range";
import {
  VIDEO_STEP,
  VIDEO_TITLES,
  preferredVideoMime,
  validateVideoRange,
  type VideoKind,
  type VideoFormat,
  type VideoFrame,
} from "@/lib/map-video";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Only the admin sees this control; each data request independently verifies the role. */
export default function MapVideoExport({ kind }: { kind: VideoKind }) {
  const { isAdmin } = useIsStaff();
  const [mapArea] = useMapArea();
  const getBounds = useServerFn(getMapVideoBounds),
    getChunk = useServerFn(getMapVideoChunk);
  const id = useId(),
    abort = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [format, setFormat] = useState<VideoFormat>("square");
  const [area, setArea] = useState<"sk" | "region">("sk");
  const [fps, setFps] = useState(4);
  const [product, setProduct] = useState<"cappi2km" | "zmax">("cappi2km");
  const [busy, setBusy] = useState(false),
    [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [mime, setMime] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    url: string;
    filename: string;
    label: string;
    missing: number;
    frames: number;
  } | null>(null);
  const bounds = useQuery({
    queryKey: ["map-video-bounds", kind, product],
    enabled: isAdmin && open,
    queryFn: () => getBounds({ data: { kind, product } }),
    staleTime: 0,
    retry: 1,
  });
  useEffect(() => {
    if (open)
      setMime(
        preferredVideoMime(
          (m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
        ),
      );
  }, [open]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!result) return;
    return () => URL.revokeObjectURL(result.url);
  }, [result]);
  const invalidate = () => {
    setResult(null);
    setError("");
  };
  const preset = (hours: number) => {
    if (!bounds.data) return;
    const end = Math.floor(Date.parse(bounds.data.newest) / VIDEO_STEP) * VIDEO_STEP;
    const start = Math.max(
      end - hours * 3_600_000,
      Math.ceil(Date.parse(bounds.data.oldest) / VIDEO_STEP) * VIDEO_STEP,
    );
    setFrom(bratislavaInput(new Date(start).toISOString()));
    setTo(bratislavaInput(new Date(end).toISOString()));
    invalidate();
  };
  useEffect(() => {
    if (!open || !bounds.data || from) return;
    const end = Math.floor(Date.parse(bounds.data.newest) / VIDEO_STEP) * VIDEO_STEP;
    setTo(bratislavaInput(new Date(end).toISOString()));
    setFrom(
      bratislavaInput(
        new Date(
          Math.max(
            end - 3_600_000,
            Math.ceil(Date.parse(bounds.data.oldest) / VIDEO_STEP) * VIDEO_STEP,
          ),
        ).toISOString(),
      ),
    );
  }, [open, bounds.data, from]);
  if (!isAdmin) return null;
  const generate = async () => {
    const start = parseBratislavaInput(from),
      end = parseBratislavaInput(to);
    if (!start || !end) {
      setError("Zadajte jednoznačný dátum a čas v SR (zmena letného času môže byť nejednoznačná).");
      return;
    }
    const range = { kind, from: start, to: end, product };
    const invalid = validateVideoRange(range);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (
      !bounds.data ||
      Date.parse(start) < Date.parse(bounds.data.oldest) ||
      Date.parse(end) > Date.parse(bounds.data.newest)
    ) {
      setError("Zvolené obdobie je mimo dostupnej histórie. Vyberte čas z uvedeného rozsahu.");
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const framesByTime = new Map<string, VideoFrame>();
      if (kind === "radar") {
        setProgress("Načítavam zoznam radarových snímok…");
        const frames = await getChunk({ data: range });
        controller.signal.throwIfAborted();
        frames.forEach((f) => framesByTime.set(f.time, f));
      } else {
        const count = Math.ceil((Date.parse(end) - Date.parse(start)) / 3_600_000);
        for (let part = 0; part < count; part++) {
          controller.signal.throwIfAborted();
          setProgress(`Načítavam merania: ${part + 1} / ${count}`);
          const a = Date.parse(start) + part * 3_600_000,
            b = Math.min(a + 3_600_000, Date.parse(end));
          const chunk = await getChunk({
            data: { ...range, from: new Date(a).toISOString(), to: new Date(b).toISOString() },
          });
          controller.signal.throwIfAborted();
          chunk.forEach((f) => framesByTime.set(f.time, f));
        }
      }
      const frames = [...framesByTime.values()].sort((a, b) => a.time.localeCompare(b.time));
      const missing = frames.filter((f) => (kind === "radar" ? !f.file : !f.points.length)).length;
      if (missing === frames.length)
        throw new Error("Pre toto obdobie nemáme použiteľné merania. Video sa nevytvorilo.");
      setProgress("Pripravujem mapový podklad…");
      const { recordMapVideo } = await import("@/lib/map-video-render");
      const video = await recordMapVideo(
        frames,
        { range, format, area, fps },
        controller.signal,
        (done, total) => setProgress(`Pripravujem video: ${done} / ${total} snímok`),
      );
      controller.signal.throwIfAborted();
      const filename = `sws-${kind}-${area}-${start.slice(0, 16).replace(/[-:T]/g, "")}-${end.slice(0, 16).replace(/[-:T]/g, "")}-${format}.${video.extension}`;
      setResult({
        blob: video.blob,
        url: URL.createObjectURL(video.blob),
        filename,
        label: precipRangeLabel(range),
        missing,
        frames: frames.length,
      });
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Video sa nepodarilo vytvoriť.");
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
        setProgress("");
      }
    }
  };
  const close = (next: boolean) => {
    if (!next) {
      abort.current?.abort();
      setResult(null);
    } else {
      setArea(mapArea);
      setFrom("");
      setTo("");
      setError("");
    }
    setOpen(next);
  };
  const save = async () => {
    if (!result) return;
    // File delivery must begin on the fresh user click, not after rendering awaits.
    const file = new File([result.blob], result.filename, { type: result.blob.type });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: VIDEO_TITLES[kind] });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => close(true)}>
        <Film className="mr-2 h-4 w-4" />
        Stiahnuť video
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{VIDEO_TITLES[kind]} — video</DialogTitle>
            <DialogDescription>
              Minulé merania SHMÚ, nie predpoveď. Najprv pripravte náhľad a až potom stiahnite
              video. Všetky časy sú v SR.
            </DialogDescription>
          </DialogHeader>
          {bounds.isPending ? (
            <p role="status">Načítavam dostupné obdobie…</p>
          ) : bounds.error ? (
            <p role="alert">
              Históriu sa nepodarilo načítať.{" "}
              <Button variant="link" onClick={() => void bounds.refetch()}>
                Skúsiť znova
              </Button>
            </p>
          ) : bounds.data ? (
            <p className="text-xs text-muted-foreground">
              Dostupná história:{" "}
              {precipRangeLabel({ from: bounds.data.oldest, to: bounds.data.newest })}. Pokrytie sa
              líši podľa stanice; nejde o úplný archív.
            </p>
          ) : (
            <p role="alert">História tejto mapy nie je dostupná.</p>
          )}
          <fieldset disabled={busy} className="min-w-0 space-y-4 disabled:opacity-60">
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 12, 24].map((h) => (
                <Button
                  key={h}
                  size="sm"
                  variant="secondary"
                  disabled={!bounds.data}
                  onClick={() => preset(h)}
                >
                  {h} h
                </Button>
              ))}
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`${id}-from`}>Od (čas SR)</Label>
                <Input
                  className="min-w-0 max-w-full"
                  id={`${id}-from`}
                  type="datetime-local"
                  step={600}
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    invalidate();
                  }}
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`${id}-to`}>Do (čas SR)</Label>
                <Input
                  className="min-w-0 max-w-full"
                  id={`${id}-to`}
                  type="datetime-local"
                  step={600}
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    invalidate();
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${id}-area`}>Oblasť videa</Label>
                <Select
                  value={area}
                  onValueChange={(v) => {
                    setArea(v as "sk" | "region");
                    invalidate();
                  }}
                >
                  <SelectTrigger id={`${id}-area`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sk">Slovensko</SelectItem>
                    <SelectItem value="region">Slovensko a okolie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${id}-format`}>Formát videa</Label>
                <Select
                  value={format}
                  onValueChange={(v) => {
                    setFormat(v as VideoFormat);
                    invalidate();
                  }}
                >
                  <SelectTrigger id={`${id}-format`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="square">Štvorec 1080 × 1080</SelectItem>
                    <SelectItem value="story">Story 1080 × 1920</SelectItem>
                    <SelectItem value="wide">Široké 1920 × 1080</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${id}-fps`}>Rýchlosť prehrávania</Label>
                <Select
                  value={String(fps)}
                  onValueChange={(v) => {
                    setFps(Number(v));
                    invalidate();
                  }}
                >
                  <SelectTrigger id={`${id}-fps`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">Pomalá · 2 snímky/s</SelectItem>
                    <SelectItem value="4">Bežná · 4 snímky/s</SelectItem>
                    <SelectItem value="8">Rýchla · 8 snímok/s</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {kind === "radar" && (
                <div className="space-y-1">
                  <Label htmlFor={`${id}-product`}>Radarový produkt</Label>
                  <Select
                    value={product}
                    onValueChange={(v) => {
                      setProduct(v as "cappi2km" | "zmax");
                      setFrom("");
                      setTo("");
                      invalidate();
                    }}
                  >
                    <SelectTrigger id={`${id}-product`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cappi2km">CAPPI 2 km</SelectItem>
                      <SelectItem value="zmax">Maximum odrazivosti</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </fieldset>
          <p className="text-xs text-muted-foreground">
            Krok je 10 minút. Chýbajúce snímky budú označené, hodnoty sa nedopočítavajú.{" "}
            {kind !== "radar" && "Pri výreze okolia sú staničné merania iba zo Slovenska. "}
            {mime?.startsWith("video/mp4")
              ? "Výstup: MP4."
              : mime
                ? "Tento prehliadač použije WebM namiesto MP4."
                : "Prehliadač nepodporuje export videa."}{" "}
            Počas prípravy nechajte túto kartu otvorenú v popredí.
          </p>
          {busy && (
            <div role="status" className="flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              {progress}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {result && (
            <div className="space-y-2">
              <video
                aria-label="Náhľad videa mapy"
                src={result.url}
                controls
                playsInline
                preload="metadata"
                className="mx-auto max-h-[45dvh] w-full rounded-lg border border-border"
              />
              <p className="text-xs text-muted-foreground">
                {result.label} · {result.frames} snímok · {result.missing} časov bez meraní. Aj
                ostatné snímky môžu mať chýbajúce stanice.
              </p>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {busy ? (
              <Button variant="outline" onClick={() => abort.current?.abort()}>
                Zrušiť prípravu
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => close(false)}>
                Zavrieť
              </Button>
            )}
            {!busy && (
              <Button disabled={!bounds.data || !mime} onClick={() => void generate()}>
                {result ? "Pripraviť znova" : "Pripraviť náhľad"}
              </Button>
            )}
            {result && (
              <Button onClick={() => void save()}>
                Stiahnuť {result.filename.endsWith(".mp4") ? "MP4" : "WebM"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
