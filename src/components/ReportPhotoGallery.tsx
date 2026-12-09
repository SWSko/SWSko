import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import SingleReportImageButton from "@/components/SingleReportImageButton";
import type { CountryCode } from "@/lib/countries";
import { styleForJav } from "@/lib/jav-style";
import { photoSrc, REPORT_PHOTO_HOURS } from "@/lib/report-photo";
import { listReportPhotos } from "@/lib/report-photo.functions";
import type { Report } from "@/lib/reports.functions";

const when = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

/** Fotogaléria hlásení za posledných 24 hodín (záložka Fotky pri hláseniach). */
export default function ReportPhotoGallery({ country = "SK" }: { country?: CountryCode }) {
  const list = useServerFn(listReportPhotos);
  const { data, isLoading } = useQuery({
    queryKey: ["report-photos", country],
    queryFn: () => list({ data: { country } }),
    refetchInterval: 2 * 60_000,
    staleTime: 60_000,
  });
  const [open, setOpen] = useState<Report | null>(null);
  const photos = (data ?? []).filter((r) => r.obrazok_url);
  return (
    <section className="mt-4">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold">
        <Camera className="h-5 w-5 text-primary" /> Fotky z hlásení
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Fotky od pozorovateľov za posledných {REPORT_PHOTO_HOURS} hodín. Potom sa zmažú.
      </p>
      {!photos.length ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {isLoading
            ? "Načítavam fotky…"
            : "Zatiaľ žiadne fotky. Pridaj fotku k svojmu hláseniu tlačidlom +."}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setOpen(r)}
            className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-card text-left"
          >
            <img
              src={photoSrc(r.obrazok_url)!}
              alt={`${r.typ_javu} — ${r.lokalita}`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-xs text-white">
              <span className="flex items-center gap-1.5 font-semibold">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: styleForJav(r.typ_javu).color }}
                />
                <span className="truncate">{r.typ_javu}</span>
              </span>
              <span className="block truncate opacity-85">
                {r.lokalita} · {when(r.created_at)}
              </span>
            </span>
          </button>
        ))}
      </div>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {open.typ_javu} — {open.lokalita}
                </DialogTitle>
                <DialogDescription>
                  {open.okres ? `okres ${open.okres.replace(/^okres\s+/i, "")} · ` : ""}
                  {open.author_name ?? "Anonym"} · {when(open.created_at)}
                </DialogDescription>
              </DialogHeader>
              <img
                src={photoSrc(open.obrazok_url)!}
                alt={`${open.typ_javu} — ${open.lokalita}`}
                className="max-h-[60vh] w-full rounded-lg object-contain"
              />
              {open.text_hlasenia ? <p className="text-sm">{open.text_hlasenia}</p> : null}
              <div className="flex justify-end">
                <SingleReportImageButton report={open} country={country} />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
