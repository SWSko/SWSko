import { useState } from "react";
import { useT } from "@/i18n";
import { Loader2Icon, UploadIcon, XIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/image-compress";

type Props = {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  id?: string;
  bucket?: string;
  /** Voliteľný priečinok v buckete (napr. ID používateľa). */
  folder?: string;
};

export function ImageUpload({
  value,
  onChange,
  label,
  id = "image",
  bucket = "forecast-images",
  folder,
}: Props) {
  const t = useT();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    if (!original) return;
    setUploading(true);
    setError(null);
    try {
      const file = await compressImage(original);
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${folder ? `${folder}/` : ""}${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr) throw signErr;
      onChange(signed.signedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("component.imageUpload.error"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label ?? t("component.imageUpload.label")}</Label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium hover:border-accent/50">
          {uploading ? (
            <Loader2Icon className="h-4 w-4 animate-spin" />
          ) : (
            <UploadIcon className="h-4 w-4" />
          )}
          {uploading
            ? t("component.imageUpload.uploading")
            : value
              ? t("component.imageUpload.replace")
              : t("component.imageUpload.upload")}
          <input
            id={id}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <XIcon className="h-4 w-4" />
            {t("component.imageUpload.remove")}
          </button>
        )}
      </div>
      {value && (
        <img
          src={value}
          alt={t("component.imageUpload.preview")}
          className="mt-2 max-h-64 rounded-lg border border-border object-cover"
        />
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
