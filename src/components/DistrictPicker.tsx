import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Home, Loader2, LocateFixed, Search } from "lucide-react";
import type { CountryCode } from "@/lib/countries";
import { districtList } from "@/lib/district-lookup";
import { nearestDistrict } from "@/lib/district-search";
import { loadObce, nearestObec, searchPlaces, type Obec, type PlaceHit } from "@/lib/place-search";
import { Button } from "@/components/ui/button";

/** Poloha ďalej než toľko km od najbližšieho okresného bodu je mimo zvolenej krajiny. */
const MAX_KM = 60;
/** Najväčšia vzdialenosť k najbližšej obci – ďalej ideme podľa okresu. */
const MAX_KM_OBEC = 12;

type Props = {
  country: CountryCode;
  okres: string | null;
  onChange: (name: string) => void;
  /** domáci okres z profilu (ak patrí do tejto krajiny) */
  homeOkres?: string | null;
  /** práve zobrazená obec (text v poli) */
  obec?: string | null;
  /** výber obce; bez neho sa obec prevedie na svoj okres */
  onObecChange?: (obec: string, okres: string) => void;
};

/** Výber okresu: hľadanie s našepkávačom, najbližší okres podľa polohy a návrat k domácemu okresu. */
export default function DistrictPicker({
  country,
  okres,
  onChange,
  homeOkres,
  obec,
  onObecChange,
}: Props) {
  const districts = districtList(country);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  /** null = pole ukazuje vybraný okres, text = návštevník práve hľadá */
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // na Slovensku hľadá aj obce: „Terchová“ → okres Žilina
  const [obce, setObce] = useState<Obec[] | null>(null);
  const wantObce = country === "SK" && (query ?? "").trim().length >= 2;
  useEffect(() => {
    if (!wantObce || obce) return;
    let live = true;
    void loadObce().then((list) => {
      if (live) setObce(list);
    });
    return () => {
      live = false;
    };
  }, [wantObce, obce]);
  const matches = useMemo(
    () => searchPlaces(districts, wantObce ? obce : null, query ?? ""),
    [districts, query, wantObce, obce],
  );
  const index = Math.min(active, Math.max(0, matches.length - 1));

  const close = () => {
    setOpen(false);
    setQuery(null);
    setActive(0);
  };
  const pick = (name: string) => {
    setNote(null);
    close();
    inputRef.current?.blur();
    onChange(name);
  };
  const pickHit = (hit: Pick<PlaceHit, "okres" | "obec">) => {
    if (!hit.obec || !onObecChange) return pick(hit.okres);
    setNote(null);
    close();
    inputRef.current?.blur();
    onObecChange(hit.obec, hit.okres);
  };

  const locate = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNote("Tento prehliadač nevie zistiť polohu.");
      return;
    }
    setLocating(true);
    setNote(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (onObecChange) {
          const near = nearestObec(await loadObce(), pos.coords.latitude, pos.coords.longitude);
          if (near && near.km <= MAX_KM_OBEC) {
            setLocating(false);
            // okresné mesto má vlastnú, úplnejšiu stránku okresu
            const { n, o } = near.obec;
            pickHit({ okres: o, obec: n === o ? undefined : n });
            return;
          }
        }
        setLocating(false);
        const hit = nearestDistrict(country, pos.coords.latitude, pos.coords.longitude);
        if (!hit || hit.km > MAX_KM) {
          setNote("Tvoja poloha je mimo tejto krajiny – vyber okres zo zoznamu.");
          return;
        }
        pick(hit.name);
      },
      (err) => {
        setLocating(false);
        setNote(
          err.code === err.PERMISSION_DENIED
            ? "Prístup k polohe je zakázaný – povoľ ho v prehliadači alebo vyber okres zo zoznamu."
            : "Polohu sa nepodarilo zistiť – vyber okres zo zoznamu.",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  };

  return (
    <div>
      <label
        htmlFor="okres-search"
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {country === "SK" ? "Obec alebo okres" : "Okres"}
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <div className="relative min-w-0 flex-1 basis-56 sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            ref={inputRef}
            id="okres-search"
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && matches[index] ? `${listId}-${index}` : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={country === "SK" ? "Napíš obec alebo okres…" : "Napíš názov okresu…"}
            value={query ?? obec ?? okres ?? ""}
            onFocus={(e) => {
              setOpen(true);
              e.currentTarget.select();
            }}
            onBlur={close}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setOpen(true);
                setActive(Math.min(index + 1, matches.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive(Math.max(index - 1, 0));
              } else if (e.key === "Enter") {
                const hit = matches[index];
                if (open && hit) {
                  e.preventDefault();
                  pickHit(hit);
                }
              } else if (e.key === "Escape") {
                close();
              }
            }}
            className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm outline-hidden focus:border-primary"
          />
          {open ? (
            <ul
              id={listId}
              role="listbox"
              aria-label="Okresy"
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-lg"
            >
              {matches.length ? (
                matches.map((d, i) => (
                  <li
                    key={d.key}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={!d.sub && d.okres === okres}
                    // mousedown, aby výber prebehol skôr, než pole stratí fokus
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickHit(d);
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={`cursor-pointer px-3 py-2 text-sm ${
                      i === index ? "bg-primary/15 text-foreground" : ""
                    } ${!d.sub && d.okres === okres ? "font-semibold text-primary" : ""}`}
                  >
                    {d.label}
                    {d.sub ? (
                      <span className="ml-1.5 text-xs text-muted-foreground">· {d.sub}</span>
                    ) : null}
                  </li>
                ))
              ) : (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  {country === "SK"
                    ? "Žiadna obec ani okres nezodpovedá."
                    : "Žiadny okres nezodpovedá."}
                </li>
              )}
            </ul>
          ) : null}
        </div>
        <Button type="button" variant="outline" onClick={locate} disabled={locating}>
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          Podľa polohy
        </Button>
        {homeOkres && (homeOkres !== okres || obec) ? (
          <Button type="button" variant="outline" onClick={() => pick(homeOkres)}>
            <Home className="h-4 w-4" />
            Môj okres
          </Button>
        ) : null}
      </div>
      {note ? (
        <p role="status" className="mt-1.5 text-xs text-amber-300">
          {note}
        </p>
      ) : null}
    </div>
  );
}
