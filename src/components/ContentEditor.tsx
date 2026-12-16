import { useRef, useState } from "react";
import { ImagePlusIcon, Loader2Icon } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/image-compress";

type Props = {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  required?: boolean;
  className?: string;
  bucket?: string;
};

/** Textové pole s tlačidlom na vloženie obrázka na miesto kurzora. */
export function ContentEditor({
  id = "content",
  value,
  onChange,
  rows = 12,
  required,
  className,
  bucket = "forecast-images",
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setUploading(true);
    setError(null);
    try {
      const file = await compressImage(original);
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `inline/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr) throw signErr;
      const caption = (window.prompt("Popis pod obrázkom (nepovinné):") ?? "").replace(
        /[[\]]/g,
        "",
      );
      const pos = caret.current ?? value.length;
      const before = value.slice(0, pos).replace(/\s*$/, "");
      const after = value.slice(pos).replace(/^\s*/, "");
      const marker = `![${caption}](${signed.signedUrl})`;
      const next = `${before}${before ? "\n\n" : ""}${marker}\n\n${after}`;
      onChange(next);
      const newPos = (before ? before.length + 2 : 0) + marker.length + 2;
      requestAnimationFrame(() => {
        ref.current?.focus();
        ref.current?.setSelectionRange(newPos, newPos);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Obrázok sa nepodarilo nahrať.");
    } finally {
      setUploading(false);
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
          {uploading ? (
            <Loader2Icon className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlusIcon className="h-4 w-4" />
          )}
          {uploading ? "Nahrávam…" : "Vložiť obrázok sem"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFile}
            disabled={uploading}
          />
        </label>
        <span className="text-xs text-muted-foreground">
          Obrázok sa vloží na miesto kurzora, potom môžeš písať ďalej.
        </span>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
