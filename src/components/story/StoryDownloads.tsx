import { useEffect, useRef, useState } from "react";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { VideoFormat } from "@/lib/map-video";
import { saveVideo } from "@/lib/save-video";
import { downloadBlob } from "@/lib/social-image";
import { slugify } from "@/lib/supabase-helpers";
import type { ShareStory } from "@/lib/weather-story-share";

const FORMATS: { id: VideoFormat; name: string; size: string; ratio: string }[] = [
  { id: "fb", name: "Facebook", size: "1080 × 1080", ratio: "aspect-square" },
  { id: "story", name: "Instagram Story", size: "1080 × 1920", ratio: "aspect-[9/16]" },
];

/** Obrázky a videá na sociálne siete. */
export function StoryDownloads({ story }: { story: ShareStory }) {
  return (
    <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Na Facebook a Instagram</h2>
      <div className="mt-3 grid gap-6 sm:grid-cols-2">
        {FORMATS.map((f) => (
          <Format key={f.id} story={story} {...f} />
        ))}
      </div>
    </section>
  );
}

function Format({
  story,
  id,
  name,
  size,
  ratio,
}: { story: ShareStory } & (typeof FORMATS)[number]) {
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [video, setVideo] = useState<{ blob: Blob; url: string } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const { title, lead, data } = story;
  const file = `sws-${slugify(title) || "pribeh"}-${id === "fb" ? "facebook" : "ig-story"}`;

  // náhľad sa po úprave textu prekreslí, hotové video už nemusí sedieť
  useEffect(() => {
    let current = true;
    setVideo(null);
    abort.current?.abort();
    const timer = setTimeout(() => {
      void import("@/lib/weather-story-share")
        .then((m) => m.renderStoryImage({ title, lead, data }, id))
        .then((blob) => current && setImage({ blob, url: URL.createObjectURL(blob) }))
        .catch(() => current && toast.error("Obrázok sa nepodarilo vytvoriť."));
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [title, lead, data, id]);
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image]);
  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);
  useEffect(() => () => abort.current?.abort(), []);

  const make = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress("Pripravujem video…");
    try {
      const { renderStoryVideo } = await import("@/lib/weather-story-share");
      const blob = await renderStoryVideo(story, id, controller.signal, (done, total) =>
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
