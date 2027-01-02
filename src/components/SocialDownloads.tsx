import { useEffect, useRef, useState } from "react";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { VideoFormat } from "@/lib/map-video";
import { saveVideo } from "@/lib/save-video";
import { downloadBlob } from "@/lib/social-image";

const FORMATS: { id: VideoFormat; name: string; size: string; ratio: string }[] = [
  { id: "fb", name: "Facebook", size: "1080 × 1080", ratio: "aspect-square" },
  { id: "story", name: "Instagram Story", size: "1080 × 1920", ratio: "aspect-[9/16]" },
];

type Props = {
  title: string;
  /** začiatok názvu súboru, bez prípony */
  file: string;
  /** z čoho sa kreslí; po zmene sa náhľad prekreslí a hotové video zahodí */
  source: unknown;
  image: (format: VideoFormat) => Promise<Blob>;
  video: (
    format: VideoFormat,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void,
  ) => Promise<Blob>;
};

/** Obrázok a video pre Facebook aj Instagram Story, s náhľadom. */
export function SocialDownloads(props: Props) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {FORMATS.map((f) => (
        <Format key={f.id} {...props} {...f} />
      ))}
    </div>
  );
}

export function SocialDialog({
  description,
  onClose,
  ...props
}: Props & { description: string; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{props.title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <SocialDownloads {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Format({
  title,
  file: base,
  source,
  image: makeImage,
  video: makeVideo,
  id,
  name,
  size,
  ratio,
}: Props & (typeof FORMATS)[number]) {
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [video, setVideo] = useState<{ blob: Blob; url: string } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const draw = useRef(makeImage);
  draw.current = makeImage;
  const file = `${base}-${id === "fb" ? "facebook" : "ig-story"}`;

  // náhľad sa po zmene prekreslí, hotové video už nemusí sedieť
  useEffect(() => {
    let current = true;
    setVideo(null);
    abort.current?.abort();
    const timer = setTimeout(() => {
      void draw
        .current(id)
        .then((blob) => current && setImage({ blob, url: URL.createObjectURL(blob) }))
        .catch(() => current && toast.error("Obrázok sa nepodarilo vytvoriť."));
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [source, id]);
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image]);
  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);
  useEffect(() => () => abort.current?.abort(), []);

  const make = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress("Pripravujem video…");
    try {
      const blob = await makeVideo(id, controller.signal, (done, total) =>
        setProgress(`Video: ${Math.round((done / total) * 100)} %`),
      );
      setVideo({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      if (!controller.signal.aborted)
        toast.error(e instanceof Error ? e.message : "Video sa nepodarilo vytvoriť.");
    } finally {
      setProgress(null);
    }
  };
  const ext = video?.blob.type.includes("webm") ? "webm" : "mp4";
  return (
    <div>
      <h3 className="font-medium">
        {name} <span className="text-sm font-normal text-muted-foreground">{size}</span>
      </h3>
      <div className={`mt-2 max-h-[32rem] overflow-hidden rounded-lg bg-muted/50 ${ratio}`}>
        {video ? (
          <video
            src={video.url}
            controls
            autoPlay
            muted
            loop
            playsInline
            className="h-full w-full object-contain"
          />
        ) : (
          image && (
            <img
              src={image.url}
              alt={`Náhľad pre ${name}`}
              className="h-full w-full object-contain"
            />
          )
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!image}
          onClick={() => image && downloadBlob(image.blob, `${file}.png`)}
        >
          <DownloadIcon className="mr-2 h-4 w-4" aria-hidden /> Obrázok
        </Button>
        {video ? (
          <Button onClick={() => void saveVideo(video.blob, `${file}.${ext}`, title)}>
            <DownloadIcon className="mr-2 h-4 w-4" aria-hidden /> Stiahnuť {ext.toUpperCase()}
          </Button>
        ) : progress ? (
          <Button variant="outline" onClick={() => abort.current?.abort()} aria-live="polite">
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" aria-hidden /> {progress} Zrušiť
          </Button>
        ) : (
          <Button onClick={() => void make()} disabled={!image}>
            Vytvoriť video
          </Button>
        )}
      </div>
    </div>
  );
}
