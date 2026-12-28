import { logError } from "@/lib/log-error";
import type { CountryCode } from "@/lib/countries";
import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n";
import { okresAtPoint, type DistrictShape } from "@/lib/place-okres";

type Obec = { n: string; o: string; lat: number; lon: number };

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

let cache: Obec[] | null = null;

/** Vzdialené vyhľadanie obce pre ostatné krajiny (Open-Meteo geocoding). */
const GEO_LANG: Record<Exclude<CountryCode, "SK">, string> = {
  CZ: "cs",
  AT: "de",
  PL: "pl",
  HU: "hu",
};

async function searchRemote(q: string, country: Exclude<CountryCode, "SK">): Promise<Obec[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${GEO_LANG[country]}&countryCode=${country}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    results?: {
      name: string;
      admin2?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }[];
  };
  // okres podľa polohy – názvy z vyhľadávania (napr. „Město Brno“) sa s okresmi
  // upozornení nezhodujú
  const shapes = await loadShapes(country);
  return (json.results ?? []).map((r) => ({
    n: r.name,
    o: okresAtPoint(country, r.latitude, r.longitude, shapes) ?? r.admin2 ?? r.admin1 ?? "",
    lat: r.latitude,
    lon: r.longitude,
  }));
}

const shapeCache = new Map<string, Promise<DistrictShape[]>>();
function loadShapes(country: Exclude<CountryCode, "SK">): Promise<DistrictShape[]> {
  let p = shapeCache.get(country);
  if (!p) {
    p = fetch(`/data/${country.toLowerCase()}-districts.geojson`)
      .then((r) =>
        r.ok ? (r.json() as Promise<{ features?: DistrictShape[] }>) : { features: [] },
      )
      .then((j) => j.features ?? [])
      .catch(() => [] as DistrictShape[]);
    shapeCache.set(country, p);
  }
  return p;
}

export default function ObecAutocomplete({
  value,
  onChange,
  onSelect,
  id,
  placeholder,
  required,
  disabled,
  country = "SK",
}: {
  value: string;
  onChange: (v: string) => void;
  onSelect: (obec: Obec) => void;
  id?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** krajina, z ktorej ponúkame obce */
  country?: CountryCode;
}) {
  const [obce, setObce] = useState<Obec[]>(() => (country === "SK" ? (cache ?? []) : []));
  const [remote, setRemote] = useState<Obec[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    if (country !== "SK") return;
    if (cache) {
      setObce(cache);
      return;
    }
    let cancel = false;
    fetch("/data/sk-obce.json")
      .then((r) => r.json())
      .then((d: Obec[]) => {
        if (cancel) return;
        cache = d;
        setObce(d);
      })
      .catch(logError("ObecAutocomplete"));
    return () => {
      cancel = true;
    };
  }, [country]);

  // CZ/AT: obce hľadáme online, s krátkym oneskorením po písaní
  useEffect(() => {
    if (country === "SK") return;
    const q = value.trim();
    if (q.length < 2) {
      setRemote([]);
      return;
    }
    let cancel = false;
    const t = setTimeout(() => {
      void searchRemote(q, country).then((list) => {
        if (!cancel) setRemote(list);
      });
    }, 250);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [value, country]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const suggestions = useMemo(() => {
    if (country !== "SK") return remote.slice(0, 8);
    const q = normalize(value);
    if (q.length < 2 || obce.length === 0) return [];
    const starts: Obec[] = [];
    const contains: Obec[] = [];
    for (const o of obce) {
      const n = normalize(o.n);
      if (n === q) starts.unshift(o);
      else if (n.startsWith(q)) starts.push(o);
      else if (n.includes(q)) contains.push(o);
      if (starts.length >= 8) break;
    }
    return [...starts, ...contains].slice(0, 8);
  }, [value, obce, remote, country]);

  function pick(o: Obec) {
    onChange(o.n);
    onSelect(o);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <Input
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          if (disabled) return;
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => !disabled && setOpen(true)}
        onKeyDown={(e) => {
          if (disabled || !open || suggestions.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, suggestions.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(suggestions[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={120}
        required={required}
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-popover text-popover-foreground shadow-lg">
          {suggestions.map((s, i) => (
            <li
              key={`${s.n}-${s.o}-${i}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm ${
                i === active ? "bg-accent text-accent-foreground" : ""
              }`}
            >
              <span className="font-medium">{s.n}</span>
              <span className="text-xs text-muted-foreground">
                {s.o ? `${t("map.district")} ${s.o}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
