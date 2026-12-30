import { useRef, useState } from "react";
import { FilmIcon, ImagePlusIcon, Loader2Icon } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { VIDEO_MAX_MB, checkVideo, videoFileType } from "@/lib/article-video";
import { compressImage } from "@/lib/image-compress";

type Props = {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  required?: boolean;
  className?: string;
  bucket?: string;
  /** ponúkne aj vloženie videa */
  allowVideo?: boolean;
  /** počas nahrávania, aby sa článok neuložil bez súboru */
  onUploading?: (uploading: boolean) => void;
};

/** Textové pole s tlačidlami na vloženie obrázka alebo videa na miesto kurzora. */
export function ContentEditor({
  id = "content",
  value,
  onChange,
  rows = 12,
  required,
  className,
  bucket = "forecast-images",
  allowVideo = false,
  onUploading,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [uploading, setUploading] = useState<"image" | "video" | null>(null);
  // počas nahrávania sa dá písať ďalej, súbor sa vloží do aktuálneho textu
  const latest = useRef(value);
  latest.current = value;
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>, kind: "image" | "video") {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setUploading(kind);
    onUploading?.(true);
    setError(null);
    try {
      let file = original;
      let type: { ext: string; contentType: string };
      if (kind === "video") {
        await checkVideo(file);
        type = videoFileType(file);
      } else {
        file = await compressImage(original);
        type = { ext: file.name.split(".").pop() ?? "jpg", contentType: file.type };
      }
      const path = `inline/${crypto.randomUUID()}.${type.ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: type.contentType, upsert: false });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr) throw signErr;
      const caption = (
        window.prompt(`Popis pod ${kind === "video" ? "videom" : "obrázkom"} (nepovinné):`) ?? ""
      ).replace(/[[\]]/g, "");
      const value = latest.current;
      const pos = caret.current ?? value.length;
      const before = value.slice(0, pos).replace(/\s*$/, "");
      const after = value.slice(pos).replace(/^\s*/, "");
      const marker = `!${kind === "video" ? "video" : ""}[${caption}](${signed.signedUrl})`;
      const next = `${before}${before ? "\n\n" : ""}${marker}\n\n${after}`;
      onChange(next);
      const newPos = (before ? before.length + 2 : 0) + marker.length + 2;
      requestAnimationFrame(() => {
        ref.current?.focus();
        ref.current?.setSelectionRange(newPos, newPos);
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `${kind === "video" ? "Video" : "Obrázok"} sa nepodarilo nahrať.`,
      );
    } finally {
      setUploading(null);
      onUploading?.(false);
    }
  }

  return (
    <div className="space-y-2">
      <Textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onSelect={(e) => (caret.current = e.currentTarget.selectionStart)}
        onBlur={(e) => (caret.current = e.currentTarget.selectionStart)}
        rows={rows}
        required={required}
        className={className}
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium hover:border-accent/50">
          {uploading === "image" ? (
            <Loader2Icon className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlusIcon className="h-4 w-4" />
          )}
          {uploading === "image" ? "Nahrávam…" : "Vložiť obrázok sem"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void onFile(e, "image")}
            disabled={!!uploading}
          />
        </label>
        {allowVideo && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium hover:border-accent/50">
            {uploading === "video" ? (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
              <FilmIcon className="h-4 w-4" />
            )}
            {uploading === "video" ? "Nahrávam video…" : "Vložiť video sem"}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => void onFile(e, "video")}
              disabled={!!uploading}
            />
          </label>
        )}
        <span className="text-xs text-muted-foreground">
          {allowVideo
            ? `Obrázok alebo video (MP4, najviac ${VIDEO_MAX_MB} MB) sa vloží na miesto kurzora, potom môžeš písať ďalej.`
            : "Obrázok sa vloží na miesto kurzora, potom môžeš písať ďalej."}
        </span>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
