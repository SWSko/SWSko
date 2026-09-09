import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { JAV_TYPES } from "@/lib/jav-style";
import { createReport } from "@/lib/reports.functions";
import type { CountryCode } from "@/lib/countries";

/** Formulár na pridanie hlásenia — spoločný pre SK, ČR aj Rakúsko. */
export default function ReportForm({
  onSuccess,
  country = "SK",
}: {
  onSuccess?: () => void;
  country?: CountryCode;
}) {
  const qc = useQueryClient();
  const createFn = useServerFn(createReport);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const { user, isAuthed } = useCurrentUser();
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

  useEffect(() => {
    if (!defaultName) return;
    setForm((f) => (f.author_name ? f : { ...f, author_name: defaultName }));
  }, [defaultName]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    if (form.lokalita.trim().length < 2) {
      toast.error("Zadaj lokalitu (aspoň 2 znaky).");
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      const submittedName = form.author_name.trim();
      if (isAuthed && submittedName && submittedName.length < 2) {
        toast.error("Meno musí mať aspoň 2 znaky (alebo ho nechaj prázdne).");
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }
      if (form.lat == null || form.lon == null) {
        toast.error("Vyber obec zo zoznamu (kliknutím na návrh).");
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }

      await createFn({
        data: {
          typ_javu: form.typ_javu,
          lokalita: form.lokalita.trim(),
          okres: form.okres.trim() || null,
          text_hlasenia: form.text_hlasenia.trim() || null,
          author_name: isAuthed && submittedName ? submittedName : null,
          lat: form.lat,
          lon: form.lon,
          country,
        },
      });
      toast.success("Hlásenie bolo pridané", {
        description: "Mapa aj zoznam posledných hlásení boli obnovené.",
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
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["reports", "list"] }),
        qc.invalidateQueries({ queryKey: ["reports", "okres-counts"] }),
        qc.invalidateQueries({ queryKey: ["reports", "cz"] }),
        qc.invalidateQueries({ queryKey: ["reports", "at"] }),
      ]);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nepodarilo sa uložiť hlásenie.");
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} aria-busy={submitting} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="typ">Typ javu</Label>
          <select
            id="typ"
            disabled={submitting}
            className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            value={form.typ_javu}
            onChange={(e) => setForm({ ...form, typ_javu: e.target.value })}
          >
            {JAV_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="lokalita">Lokalita *</Label>
          <ObecAutocomplete
            id="lokalita"
            country={country}
            value={form.lokalita}
            onChange={(v) => setForm({ ...form, lokalita: v })}
            onSelect={(o) =>
              setForm((f) => ({ ...f, lokalita: o.n, okres: o.o, lat: o.lat, lon: o.lon }))
            }
            placeholder={
              country === "SK" ? "Začni písať obec/mesto…" : "Začni písať názov obce/mesta…"
            }
            required
            disabled={submitting}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Vyber obec zo zoznamu — okres sa doplní automaticky.
          </p>
        </div>
        <div>
          <Label htmlFor="okres">Okres</Label>
          <Input
            id="okres"
            value={form.okres}
            disabled={submitting}
            onChange={(e) => setForm({ ...form, okres: e.target.value })}
            placeholder="napr. Košice I"
            maxLength={80}
            readOnly
          />
        </div>
        <div>
          <Label htmlFor="meno">Tvoje meno</Label>
          <Input
            id="meno"
            value={form.author_name}
            disabled={submitting || !isAuthed}
            onChange={(e) => setForm({ ...form, author_name: e.target.value })}
            placeholder={isAuthed ? "napr. Peter (nepovinné)" : "Iba pre prihlásených"}
            maxLength={60}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {isAuthed
              ? "Nepovinné — ak necháš prázdne, použije sa tvoj profil."
              : "Anonymné hlásenie. Ak sa chceš podpísať, prihlás sa."}
          </p>
        </div>
      </div>
      <div>
        <Label htmlFor="text">Popis</Label>
        <Textarea
          id="text"
          value={form.text_hlasenia}
          disabled={submitting}
          onChange={(e) => setForm({ ...form, text_hlasenia: e.target.value })}
          rows={4}
          maxLength={2000}
          placeholder="Krátky popis pozorovania..."
        />
      </div>
      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Ukladám...
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            Odoslať hlásenie
          </>
        )}
      </Button>
    </form>
  );
}
