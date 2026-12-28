import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createHailReport } from "@/lib/hail.functions";
import { HAIL_MAX_CM, parseHailSize } from "@/lib/hail";
import { compressReportPhoto } from "@/lib/report-photo";

type Place = { n: string; o: string; lat: number; lon: number };
const EMPTY = { text: "", size: "", date: "", time: "", author: "" };

/** Okno na pridanie hlásenia krúp. */
export function HailForm({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<unknown>;
}) {
  const create = useServerFn(createHailReport);
  const [form, setForm] = useState(EMPTY);
  const [place, setPlace] = useState<Place | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const size = parseHailSize(form.size);
    if (!place) {
      toast.error("Vyber lokalitu zo zoznamu.");
      return;
    }
    if (size === null) {
      toast.error(`Veľkosť zadaj v centimetroch, napríklad 3,5 (najviac ${HAIL_MAX_CM}).`);
      return;
    }
    setSaving(true);
    try {
      const base64 = photo
        ? await compressReportPhoto(photo).catch(() => {
            throw new Error("Fotku sa nepodarilo otvoriť. Skús ju uložiť ako JPG.");
          })
        : null;
      await create({
        data: {
          place: place.n,
          okres: place.o,
          lat: place.lat,
          lon: place.lon,
          size_cm: size,
          observed_on: form.date || null,
          observed_time: form.time || null,
          author: form.author,
          photo: base64,
        },
      });
      await onSaved();
      toast.success("Hlásenie krúp je na mape.");
      setForm(EMPTY);
      setPlace(null);
      setPhoto(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Hlásenie sa nepodarilo uložiť.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pridať hlásenie krúp</DialogTitle>
          <DialogDescription>Lokalita a veľkosť sú povinné, ostatné nie.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} aria-busy={saving} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="hail-place">Lokalita</Label>
            <ObecAutocomplete
              id="hail-place"
              value={form.text}
              onChange={(text) => {
                set({ text });
                setPlace(null);
              }}
              onSelect={(o) => {
                set({ text: o.n });
                setPlace(o);
              }}
              placeholder="Začni písať názov obce"
              required
              disabled={saving}
            />
            {place && <p className="text-xs text-muted-foreground">Okres {place.o}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hail-size">Veľkosť krúp (cm)</Label>
            <Input
              id="hail-size"
              inputMode="decimal"
              value={form.size}
              onChange={(e) => set({ size: e.target.value })}
              placeholder="napríklad 3,5"
              required
              disabled={saving}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="hail-date">Dátum</Label>
              <Input
                id="hail-date"
                type="date"
                value={form.date}
                onChange={(e) => set({ date: e.target.value })}
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hail-time">Čas</Label>
              <Input
                id="hail-time"
                type="time"
                value={form.time}
                onChange={(e) => set({ time: e.target.value })}
                disabled={saving}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hail-photo">Fotka</Label>
            <Input
              id="hail-photo"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              disabled={saving}
            />
            {preview && (
              <img
                src={preview}
                alt="Náhľad fotky"
                className="max-h-40 rounded-lg border border-border"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hail-author">Autor fotky</Label>
            <Input
              id="hail-author"
              value={form.author}
              maxLength={80}
              onChange={(e) => set({ author: e.target.value })}
              disabled={saving}
            />
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            {saving && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
            {saving ? "Ukladám…" : "Pridať na mapu"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
