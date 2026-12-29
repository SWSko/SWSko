import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Camera, Loader2, LocateFixed, Send } from "lucide-react";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsStaff } from "@/hooks/useIsStaff";
import { JAV_TYPES, styleForJav } from "@/lib/jav-style";
import { districtList } from "@/lib/district-lookup";
import { createReport } from "@/lib/reports.functions";
import { uploadReportPhoto } from "@/lib/report-photo.functions";
import { compressReportPhoto, REPORT_PHOTO_HOURS } from "@/lib/report-photo";
import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";
import { refreshReports } from "@/lib/reports-refresh";
import { userError } from "@/lib/user-errors";

/** Voliteľná intenzita podľa typu javu; uloží sa na začiatok textu hlásenia. */
const INTENSITY: Record<string, string[]> = {
  Krupobitie: [
    "hrach (do 1 cm)",
    "lieskový orech (2 cm)",
    "vlašský orech (3–4 cm)",
    "vajce a väčšie (5 cm+)",
  ],
  Sneženie: ["poprašok", "do 5 cm", "5–15 cm", "nad 15 cm"],
  "Silný vietor": ["bez škôd", "polámané konáre", "vyvrátené stromy", "škody na stavbách"],
  Záplava: ["voda na ceste", "zatopené dvory a pivnice", "zatopené domy"],
  Hmla: ["dohľadnosť pod 200 m", "dohľadnosť pod 50 m"],
  Poľadovica: ["miestami", "súvislá vrstva"],
  "Mrznúci dážď": ["slabý, miestami námraza", "súvislá ľadová vrstva", "ľad láme konáre a drôty"],
  "Prívalový dážď": ["voda na ceste", "zatopené dvory a pivnice"],
};
const AGO = [0, 15, 30, 60];

type Place = { n: string; o: string; lat: number; lon: number };
let obceCache: Place[] | null = null;

function distKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180;
  const x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r);
  const y = (bLat - aLat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

/** Najbližšia obec (SK) alebo okres (ostatné krajiny) k polohe používateľa. */
export async function placeFromPosition(
  country: CountryCode,
  lat: number,
  lon: number,
): Promise<Place | null> {
  let list: Place[];
  if (country === "SK") {
    obceCache ??= (await fetch("/data/sk-obce.json").then((r) => r.json())) as Place[];
    list = obceCache;
  } else {
    list = districtList(country).map((d) => ({ n: d.name, o: d.name, lat: d.lat, lon: d.lon }));
  }
  let best: Place | null = null;
  let bestD = Infinity;
  for (const p of list) {
    const d = distKm(lat, lon, p.lat, p.lon);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best ? { ...best, lat, lon } : null;
}

/** Formulár na pridanie hlásenia — spoločný pre všetkých päť krajín. */
export default function ReportForm({
  onSuccess,
  country = "SK",
}: {
  onSuccess?: () => void;
  country?: CountryCode;
}) {
  const t = useT();
  const qc = useQueryClient();
  const createFn = useServerFn(createReport);
  const uploadPhotoFn = useServerFn(uploadReportPhoto);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const { user, isAuthed } = useCurrentUser();
  const { isStaff } = useIsStaff();
  const defaultName = user?.displayName || user?.username || "";
  const [form, setForm] = useState({
    typ_javu: JAV_TYPES[0],
    lokalita: "",
    okres: "",
    text_hlasenia: "",
    author_name: "",
    lat: null as number | null,
    lon: null as number | null,
  });

  const [detail, setDetail] = useState<string | null>(null);
  const [ago, setAgo] = useState(0);
  const [locating, setLocating] = useState(false);

  function locateMe() {
    if (!navigator.geolocation) {
      toast.error(t("report.form.locError"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const p = await placeFromPosition(country, pos.coords.latitude, pos.coords.longitude);
          if (!p) throw new Error("no place");
          setForm((f) => ({ ...f, lokalita: p.n, okres: p.o, lat: p.lat, lon: p.lon }));
        } catch {
          toast.error(t("report.form.locError"));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.error(t("report.form.locError"));
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  useEffect(() => {
    if (!defaultName) return;
    setForm((f) => (f.author_name ? f : { ...f, author_name: defaultName }));
  }, [defaultName]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    if (form.lokalita.trim().length < 2) {
      toast.error(t("report.form.errLocality"));
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      const submittedName = form.author_name.trim();
      if (isAuthed && submittedName && submittedName.length < 2) {
        toast.error(t("report.form.errName"));
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }
      if (form.lat == null || form.lon == null) {
        toast.error(t("report.form.errSelectPlace"));
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }

      let obrazok_url: string | null = null;
      if (photo) {
        try {
          obrazok_url = (
            await uploadPhotoFn({ data: { base64: await compressReportPhoto(photo) } })
          ).url;
        } catch {
          toast.error("Fotku sa nepodarilo nahrať, hlásenie odošleme bez nej.");
        }
      }
      await createFn({
        data: {
          obrazok_url,
          typ_javu: form.typ_javu,
          lokalita: form.lokalita.trim(),
          okres: form.okres.trim() || null,
          // Intenzita a čas pozorovania nemajú vlastné stĺpce, preto idú na začiatok textu.
          text_hlasenia:
            [
              detail ? `Intenzita: ${detail}.` : "",
              ago > 0 ? `Pozorované pred ${ago} min.` : "",
              form.text_hlasenia.trim(),
            ]
              .filter(Boolean)
              .join(" ") || null,
          author_name: isAuthed && submittedName ? submittedName : null,
          lat: form.lat,
          lon: form.lon,
          country,
        },
      });
      toast.success(t("report.form.successTitle"), {
        description: t("report.form.successDesc"),
      });
      setForm({
        typ_javu: JAV_TYPES[0],
        lokalita: "",
        okres: "",
        text_hlasenia: "",
        author_name: defaultName,
        lat: null,
        lon: null,
      });
      setDetail(null);
      setAgo(0);
      setPhoto(null);
      await refreshReports(qc);
      void qc.invalidateQueries({ queryKey: ["report-photos"] });
      onSuccess?.();
    } catch (err) {
      toast.error(userError(err, t("report.form.errSave")));
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} aria-busy={submitting} className="space-y-5">
      <fieldset disabled={submitting}>
        <legend className="mb-2 text-sm font-medium">{t("report.form.type")}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {JAV_TYPES.map((typ) => {
            const s = styleForJav(typ);
            const on = form.typ_javu === typ;
            return (
              <button
                key={typ}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setForm({ ...form, typ_javu: typ });
                  setDetail(null);
                }}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center text-[11px] font-medium leading-tight transition-colors ${on ? "border-primary bg-primary/15 text-foreground" : "border-border bg-card/40 text-muted-foreground hover:bg-accent/40"}`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-sm"
                  style={{ background: s.color }}
                >
                  {s.emoji}
                </span>
                {javLabel(typ, t)}
              </button>
            );
          })}
        </div>
      </fieldset>

      {INTENSITY[form.typ_javu] ? (
        <fieldset disabled={submitting}>
          <legend className="mb-2 text-sm font-medium">{t("report.form.detail")}</legend>
          <div className="flex flex-wrap gap-2">
            {INTENSITY[form.typ_javu]!.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={detail === d}
                onClick={() => setDetail(detail === d ? null : d)}
                className={`min-h-10 rounded-full border px-3 text-sm ${detail === d ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/40"}`}
              >
                {d}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          onClick={locateMe}
          disabled={submitting || locating}
          className="h-11 w-full gap-2"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          {locating ? t("report.form.locating") : t("report.form.useLocation")}
        </Button>
        {form.lat != null && form.okres ? (
          <p className="text-sm">
            <strong>{form.lokalita}</strong>
            <span className="text-muted-foreground"> · {form.okres}</span>
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="lokalita">{t("report.form.orPickPlace")}</Label>
          <ObecAutocomplete
            id="lokalita"
            country={country}
            value={form.lokalita}
            onChange={(v) => setForm({ ...form, lokalita: v })}
            onSelect={(o) =>
              setForm((f) => ({ ...f, lokalita: o.n, okres: o.o, lat: o.lat, lon: o.lon }))
            }
            placeholder={
              country === "SK" ? t("report.form.placeholderSk") : t("report.form.placeholderOther")
            }
            required
            disabled={submitting}
          />
        </div>
        <fieldset disabled={submitting}>
          <legend className="mb-2 text-sm font-medium">{t("report.form.when")}</legend>
          <div className="flex flex-wrap gap-2">
            {AGO.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={ago === m}
                onClick={() => setAgo(m)}
                className={`min-h-10 rounded-full border px-3 text-sm ${ago === m ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/40"}`}
              >
                {m === 0 ? t("report.form.whenNow") : t("report.form.whenAgo", { min: m })}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="meno">{t("report.form.yourName")}</Label>
          <Input
            id="meno"
            value={isStaff ? form.author_name : defaultName}
            disabled={submitting || !isStaff}
            onChange={(e) => setForm({ ...form, author_name: e.target.value })}
            placeholder={
              isAuthed ? t("report.form.namePlaceholder") : t("report.form.namePlaceholderGuest")
            }
            maxLength={60}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {isStaff
              ? t("report.form.nameHintStaff")
              : isAuthed
                ? t("report.form.nameHintAuthed")
                : t("report.form.nameHintGuest")}
          </p>
        </div>
      </div>
      <div>
        <Label htmlFor="text">{t("report.form.description")}</Label>
        <Textarea
          id="text"
          value={form.text_hlasenia}
          disabled={submitting}
          onChange={(e) => setForm({ ...form, text_hlasenia: e.target.value })}
          rows={4}
          maxLength={2000}
          placeholder={t("report.form.descPlaceholder")}
        />
      </div>
      <div>
        <Label htmlFor="report-photo">Fotka (nepovinné)</Label>
        {photoPreview ? (
          <div className="mt-1 flex items-center gap-3">
            <img
              src={photoPreview}
              alt="Náhľad fotky"
              className="h-20 w-20 rounded-lg object-cover"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPhoto(null)}
              disabled={submitting}
            >
              Odstrániť
            </Button>
          </div>
        ) : (
          <label
            htmlFor="report-photo"
            className="mt-1 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border text-sm text-muted-foreground hover:text-foreground"
          >
            <Camera className="h-4 w-4" /> Pridať fotku
          </label>
        )}
        <input
          id="report-photo"
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={submitting}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPhoto(f);
            e.target.value = "";
          }}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Fotka sa ukáže v galérii hlásení a po {REPORT_PHOTO_HOURS} hodinách sa zmaže.
        </p>
      </div>
      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t("report.form.saving")}
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            {t("report.form.submit")}
          </>
        )}
      </Button>
    </form>
  );
}
