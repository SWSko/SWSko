import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, Loader2, LocateFixed, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { placeFromPosition } from "@/components/ReportForm";
import { createReport } from "@/lib/reports.functions";
import { userError } from "@/lib/user-errors";
import { uploadSnowPhoto } from "@/lib/snow-photo.functions";

/** Zmenší fotku na max. 1280 px a vráti JPEG v base64. */
async function compressPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/jpeg", 0.82);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
import { formatSnowText, SNOW_JAV, SNOW_QUICK, snowColor } from "@/lib/snow";

type Place = { n: string; o: string; lat: number; lon: number };

/** Formulár: výška snehovej pokrývky v cm na danom mieste. */
export default function SnowForm({ onSuccess }: { onSuccess?: () => void }) {
  const createFn = useServerFn(createReport);
  const uploadFn = useServerFn(uploadSnowPhoto);
  const [photo, setPhoto] = useState<File | null>(null);
  const qc = useQueryClient();
  const [place, setPlace] = useState<Place | null>(null);
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState<string>("");
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  const cm = depth === "" ? null : Number(depth);
  const valid = cm != null && Number.isFinite(cm) && cm >= 0 && cm <= 500;

  const locate = () => {
    if (!navigator.geolocation)
      return toast.error("Polohu sa nepodarilo zistiť, vyber obec ručne.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const p = await placeFromPosition("SK", pos.coords.latitude, pos.coords.longitude);
          if (!p) throw new Error();
          setPlace(p);
          setQuery(p.n);
        } catch {
          toast.error("Polohu sa nepodarilo zistiť, vyber obec ručne.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.error("Polohu sa nepodarilo zistiť, vyber obec ručne.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!place) return toast.error("Vyber obec alebo použi svoju polohu.");
    if (!valid) return toast.error("Zadaj výšku snehu v cm (0–500).");
    setSaving(true);
    try {
      let obrazok_url: string | null = null;
      if (photo) {
        try {
          obrazok_url = (await uploadFn({ data: { base64: await compressPhoto(photo) } })).url;
        } catch {
          toast.error("Fotku sa nepodarilo nahrať, hlásenie odošleme bez nej.");
        }
      }
      await createFn({
        data: {
          typ_javu: SNOW_JAV,
          lokalita: place.n,
          okres: place.o || null,
          text_hlasenia: formatSnowText(cm!, note),
          lat: place.lat,
          lon: place.lon,
          country: "SK",
          obrazok_url,
        },
      });
      toast.success("Ďakujeme, výška snehu je na mape.");
      setDepth("");
      setNote("");
      setPhoto(null);
      await qc.invalidateQueries({ queryKey: ["snow-reports"] });
      onSuccess?.();
    } catch (err) {
      toast.error(userError(err, "Hlásenie sa nepodarilo uložiť."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5" aria-busy={saving}>
      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2"
          onClick={locate}
          disabled={locating || saving}
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          {locating ? "Zisťujem polohu…" : "Použiť moju polohu"}
        </Button>
        <Label htmlFor="snow-place">alebo vyber obec</Label>
        <ObecAutocomplete
          id="snow-place"
          country="SK"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPlace(null);
          }}
          onSelect={(o) => {
            setPlace(o);
            setQuery(o.n);
          }}
          placeholder="Napíš názov obce"
          disabled={saving}
        />
        {place ? (
          <p className="text-sm">
            <strong>{place.n}</strong>
            {place.o ? <span className="text-muted-foreground"> · okres {place.o}</span> : null}
          </p>
        ) : null}
      </div>

      <fieldset disabled={saving} className="space-y-2">
        <legend className="text-sm font-medium">Výška snehovej pokrývky</legend>
        <div className="flex items-center gap-3">
          <Input
            id="snow-depth"
            type="number"
            inputMode="numeric"
            min={0}
            max={500}
            value={depth}
            onChange={(e) => setDepth(e.target.value)}
            aria-label="Výška snehu v cm"
            className="h-14 w-32 text-2xl font-bold"
          />
          <span className="text-xl font-semibold">cm</span>
          {valid ? (
            <span
              aria-hidden="true"
              className="h-6 w-6 rounded-full"
              style={{ background: snowColor(cm!) }}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {SNOW_QUICK.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={cm === v}
              onClick={() => setDepth(String(v))}
              className={`min-h-10 rounded-full border px-3 text-sm ${cm === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/40"}`}
            >
              {v === 0 ? "bez snehu" : `${v} cm`}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Zmeraj na voľnom priestranstve mimo závejov, napr. pravítkom zapichnutým kolmo do snehu.
        </p>
      </fieldset>

      <div>
        <Label htmlFor="snow-note">Poznámka (nepovinné)</Label>
        <Textarea
          id="snow-note"
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="napr. nový sneh za noc 5 cm, mokrý sneh, závejy…"
          disabled={saving}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="snow-photo">Fotka (nepovinné)</Label>
        {photo ? (
          <div className="flex items-center gap-3">
            <img
              src={URL.createObjectURL(photo)}
              alt="Náhľad fotky"
              className="h-20 w-20 rounded-lg object-cover"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPhoto(null)}
              disabled={saving}
            >
              <X className="h-4 w-4" /> Odstrániť
            </Button>
          </div>
        ) : (
          <label
            htmlFor="snow-photo"
            className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border text-sm"
          >
            <Camera className="h-4 w-4" /> Odfotiť alebo vybrať fotku
          </label>
        )}
        <input
          id="snow-photo"
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={saving}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPhoto(f);
            e.target.value = "";
          }}
        />
      </div>

      <Button type="submit" disabled={saving} className="w-full gap-2 sm:w-auto">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Odoslať výšku snehu
      </Button>
    </form>
  );
}
