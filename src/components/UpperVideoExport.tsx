import { useEffect, useId, useRef, useState } from "react";
import { Film, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { videoDimensions, type VideoFormat } from "@/lib/map-video";
import { videoOutput, type VideoOutput } from "@/lib/map-video-encode";
import { saveVideo } from "@/lib/save-video";
import { fmtInit } from "@/lib/upper-export";
import type { View } from "@/lib/upper-render";
import { UPPER_MODEL_LABEL, type UpperFrame } from "@/lib/upper-temp";
import { renderUpperVideo, type UpperVideoInput } from "@/lib/upper-video";

const EUROPE: View = { s: 36, n: 69, w: -13, e: 38 };
const PRESETS = [24, 48, 72, 120];

type Props = {
  input: Omit<UpperVideoInput, "view">;
  /** popis zapnutých vrstiev */
  layers: string;
  /** práve zobrazený čas */
  current: number;
  getView: () => View | null;
  loadFrame: (i: number) => Promise<UpperFrame>;
  /** pri otvorení zastaví prehrávanie mapy */
  onOpen: () => void;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function UpperVideoExport(p: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          p.onOpen();
          setOpen(true);
        }}
      >
        <Film className="mr-1 h-4 w-4" /> Stiahnuť video
      </Button>
      {open && <VideoDialog {...p} onClose={() => setOpen(false)} />}
    </>
  );
}

function VideoDialog({
  input: live,
  layers,
  current,
  getView,
  loadFrame,
  onClose,
}: Props & { onClose: () => void }) {
  const id = useId();
  const abort = useRef<AbortController | null>(null);
  // nový beh modelu, ktorý príde počas prípravy, rozrobené video nezmení
  const [input] = useState(live);
  const [load] = useState(() => loadFrame);
  const [mapView] = useState(getView);
  const { meta, level } = input;
  const last = meta.times.length - 1;
  const [from, setFrom] = useState(Math.max(0, Math.min(current, last - 1)));
  const [to, setTo] = useState(last);
  const [format, setFormat] = useState<VideoFormat>("fb");
  const [area, setArea] = useState<"map" | "europe">(mapView ? "map" : "europe");
  const [fps, setFps] = useState(4);
  const [output, setOutput] = useState<VideoOutput>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    blob: Blob;
    url: string;
    filename: string;
    seconds: number;
  } | null>(null);
  const busy = status !== null;

  useEffect(() => {
    let off = false;
    const { width, height } = videoDimensions(format);
    void videoOutput(width, height).then((v) => !off && setOutput(v));
    return () => {
      off = true;
    };
  }, [format]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!result) return;
    return () => URL.revokeObjectURL(result.url);
  }, [result]);

  const change = (apply: () => void) => {
    apply();
    setResult(null);
    setError("");
  };
  const preset = (hours: number) => {
    const end = Date.parse(meta.times[from]!) + hours * 3_600_000;
    const i = meta.times.findIndex((t) => Date.parse(t) >= end);
    setTo(i < 0 ? last : i);
  };

  const generate = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setError("");
    setResult(null);
    setStatus("Načítavam snímky modelu…");
    try {
      const video = await renderUpperVideo(
        { ...input, view: area === "map" && mapView ? mapView : EUROPE },
        {
          from,
          to,
          fps,
          format,
          loadFrame: load,
          signal: controller.signal,
          onStatus: (text) => !controller.signal.aborted && setStatus(text),
        },
      );
      const stamp = (i: number) => meta.times[i]!.slice(0, 13).replace(/[-T:]/g, "");
      setResult({
        blob: video.blob,
        url: URL.createObjectURL(video.blob),
        filename: `sws-vyskova-mapa-${level}hpa-${meta.model}-${stamp(from)}-${stamp(to)}-${format === "fb" ? "facebook" : "ig-story"}.${video.extension}`,
        seconds: video.seconds,
      });
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Video sa nepodarilo vytvoriť.");
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setStatus(null);
      }
    }
  };

  const select = (
    name: string,
    label: string,
    value: string,
    set: (v: string) => void,
    options: Array<[string, string]>,
  ) => (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={`${id}-${name}`}>{label}</Label>
      <Select value={value} onValueChange={(v) => change(() => set(v))}>
        <SelectTrigger id={`${id}-${name}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, text]) => (
            <SelectItem key={v} value={v}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
  const times = meta.times.map((t, i): [string, string] => [
    String(i),
    Number.isFinite(meta.steps[i]) ? `${fmt(t)} · +${meta.steps[i]} h` : fmt(t),
  ]);

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Výšková mapa {level} hPa — video</DialogTitle>
          <DialogDescription>
            {UPPER_MODEL_LABEL[meta.model]}
            {meta.init && `, beh ${fmtInit(meta.init)}`} · {layers}. Model, hladinu a vrstvy zmeníte
            na mape. Najprv pripravte náhľad a až potom stiahnite video.
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={busy} className="min-w-0 space-y-4 disabled:opacity-60">
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {select(
              "from",
              "Od (čas SR)",
              String(from),
              (v) => {
                setFrom(Number(v));
                if (to <= Number(v)) setTo(last);
              },
              times.slice(0, -1),
            )}
            {select(
              "to",
              "Do (čas SR)",
              String(to),
              (v) => setTo(Number(v)),
              times.slice(from + 1),
            )}
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <span className="text-xs text-muted-foreground">Dĺžka od začiatku:</span>
              {PRESETS.map((h) => (
                <Button
                  key={h}
                  size="sm"
                  variant="secondary"
                  onClick={() => change(() => preset(h))}
                >
                  {h} h
                </Button>
              ))}
              <Button size="sm" variant="secondary" onClick={() => change(() => setTo(last))}>
                Do konca
              </Button>
            </div>
            {select("area", "Oblasť videa", area, (v) => setArea(v as "map" | "europe"), [
              ...(mapView ? [["map", "Výrez ako na mape"] as [string, string]] : []),
              ["europe", "Celá Európa"],
            ])}
            {select("format", "Formát videa", format, (v) => setFormat(v as VideoFormat), [
              ["fb", "Facebook video 1080 × 1080"],
              ["story", "IG Story 1080 × 1920"],
            ])}
            {select("fps", "Rýchlosť prehrávania", String(fps), (v) => setFps(Number(v)), [
              ["2", "Pomalá · 2 snímky/s"],
              ["4", "Bežná · 4 snímky/s"],
              ["8", "Rýchla · 8 snímok/s"],
            ])}
          </div>
        </fieldset>
        <p className="text-xs text-muted-foreground">
          {output === "fast"
            ? "Výstup: MP4."
            : output
              ? `Výstup: ${output === "mp4" ? "MP4" : "WebM"}. Tento prehliadač video nahráva v reálnom čase, nechajte túto kartu otvorenú v popredí. Rýchlejšie to pôjde v aktuálnom Chrome.`
              : "Prehliadač nepodporuje export videa."}
        </p>
        {busy && (
          <div role="status" className="flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            {status}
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
              {fmt(meta.times[from]!)} – {fmt(meta.times[to]!)} · {result.seconds} s ·{" "}
              {(result.blob.size / 1_048_576).toFixed(1).replace(".", ",")} MB
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {busy ? (
            <Button variant="outline" onClick={() => abort.current?.abort()}>
              Zrušiť prípravu
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>
                Zavrieť
              </Button>
              <Button
                variant={result ? "outline" : "default"}
                disabled={!output}
                onClick={() => void generate()}
              >
                {result ? "Pripraviť znova" : "Pripraviť náhľad"}
              </Button>
            </>
          )}
          {result && (
            <Button
              onClick={() =>
                void saveVideo(result.blob, result.filename, `Výšková mapa ${level} hPa`)
              }
            >
              Stiahnuť {result.filename.endsWith(".mp4") ? "MP4" : "WebM"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
