import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, Loader2, MapPin, Megaphone, X } from "lucide-react";
import { toast } from "sonner";
import { createReport } from "@/lib/reports.functions";
import { userError } from "@/lib/user-errors";
import { styleForJav } from "@/lib/jav-style";
import type { CountryCode } from "@/lib/countries";

const QUICK_TYPES = ["Dážď", "Prívalový dážď", "Silný vietor", "Búrka", "Krupobitie"] as const;

/** Rýchle hlásenie počasia priamo z mapy — poloha + jav na dva kliky. */
export default function QuickReport({
  point,
  picking,
  onPick,
  onUseGps,
  onDone,
  resolveOkres,
  outsideMessage = "Poloha je mimo Slovenska.",
  country = "SK",
}: {
  /** vybraná poloha (GPS alebo klik do mapy) */
  point: { lat: number; lon: number } | null;
  picking: boolean;
  onPick: (active: boolean) => void;
  onUseGps: () => void;
  onDone: () => void;
  resolveOkres: (lat: number, lon: number) => string | null;
  /** hláška, keď vybraná poloha nepatrí do pokrytého územia */
  outsideMessage?: string;
  /** krajina, do ktorej hlásenie patrí */
  country?: CountryCode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = useServerFn(createReport);

  const okres = point ? resolveOkres(point.lat, point.lon) : null;

  const send = async (typ: string) => {
    if (!point) {
      toast.error("Najprv vyber polohu.");
      return;
    }
    if (!okres) {
      toast.error(outsideMessage);
      return;
    }
    setBusy(true);
    try {
      await submit({
        data: {
          typ_javu: typ,
          lokalita: okres,
          okres,
          lat: point.lat,
          lon: point.lon,
          country,
        },
      });
      toast.success("Ďakujeme, hlásenie sme prijali.");
      setOpen(false);
      onDone();
    } catch (e) {
      toast.error(userError(e, "Hlásenie sa nepodarilo odoslať."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[600] hidden flex-col items-center gap-2 px-3 sm:flex">
      {open ? (
        <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Čo sa deje?</h3>
            <button
              type="button"
              aria-label="Zavrieť"
              onClick={() => {
                setOpen(false);
                onPick(false);
              }}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-2 flex gap-2">
            <button
              type="button"
              onClick={onUseGps}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-xs font-medium hover:bg-accent/50"
            >
              <Crosshair className="h-3.5 w-3.5" /> Moja poloha
            </button>
            <button
              type="button"
              onClick={() => onPick(!picking)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium ${
                picking
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-accent/50"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" /> Klik do mapy
            </button>
          </div>

          <p className="mb-2 text-[11px] text-muted-foreground">
            {okres
              ? `Poloha: okres ${okres}`
              : picking
                ? "Klikni do mapy na miesto javu."
                : "Vyber polohu — GPS alebo klik do mapy."}
          </p>

          <div className="grid grid-cols-2 gap-2">
            {QUICK_TYPES.map((typ) => {
              const s = styleForJav(typ);
              return (
                <button
                  key={typ}
                  type="button"
                  disabled={busy || !okres}
                  onClick={() => void send(typ)}
                  className="flex items-center gap-2 rounded-lg border border-border bg-card/70 px-2.5 py-2 text-xs font-medium transition hover:bg-accent/50 disabled:opacity-50"
                >
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px]"
                    style={{ background: s.color }}
                  >
                    {s.emoji}
                  </span>
                  <span className="truncate">{typ}</span>
                </button>
              );
            })}
          </div>

          <a
            href={`${country === "CZ" ? "/cz" : country === "AT" ? "/at" : ""}/hlasenia?nove=1`}
            className="mt-2 block text-center text-xs font-medium text-primary hover:underline"
          >
            Rozšírené hlásenie (intenzita, popis) →
          </a>
        </div>
      ) : null}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:brightness-110"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
          Nahlásiť počasie
        </button>
      ) : null}
    </div>
  );
}
