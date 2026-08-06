import { useEffect, useMemo, useState } from "react";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { Input } from "@/components/ui/input";
import { ArrowDown, ArrowUp, Search } from "lucide-react";

type Obec = { n: string; o: string; lat: number; lon: number };

type City = { name: string; district: string; lat: number; lon: number };

const CITIES: City[] = [
  { name: "Bratislava", district: "Bratislava", lat: 48.148, lon: 17.107 },
  { name: "Trnava", district: "Trnava", lat: 48.377, lon: 17.588 },
  { name: "Nitra", district: "Nitra", lat: 48.308, lon: 18.087 },
  { name: "Nové Zámky", district: "Nové Zámky", lat: 47.987, lon: 18.164 },
  { name: "Trenčín", district: "Trenčín", lat: 48.895, lon: 18.044 },
  { name: "Piešťany", district: "Piešťany", lat: 48.594, lon: 17.827 },
  { name: "Žilina", district: "Žilina", lat: 49.223, lon: 18.74 },
  { name: "Martin", district: "Martin", lat: 49.066, lon: 18.923 },
  { name: "Ružomberok", district: "Ružomberok", lat: 49.077, lon: 19.305 },
  { name: "Banská Bystrica", district: "Banská Bystrica", lat: 48.736, lon: 19.146 },
  { name: "Zvolen", district: "Zvolen", lat: 48.574, lon: 19.126 },
  { name: "Lučenec", district: "Lučenec", lat: 48.331, lon: 19.665 },
  { name: "Poprad", district: "Poprad", lat: 49.056, lon: 20.298 },
  { name: "Liptovský Mikuláš", district: "Liptovský Mikuláš", lat: 49.083, lon: 19.62 },
  { name: "Prešov", district: "Prešov", lat: 48.997, lon: 21.239 },
  { name: "Bardejov", district: "Bardejov", lat: 49.292, lon: 21.276 },
  { name: "Košice", district: "Košice", lat: 48.716, lon: 21.262 },
  { name: "Michalovce", district: "Michalovce", lat: 48.755, lon: 21.918 },
];

type Current = {
  temperature: number | null;
  apparent: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  wind: number | null;
  humidity: number | null;
  precipitation: number | null;
};

const EMPTY: Current = {
  temperature: null,
  apparent: null,
  weatherCode: null,
  cloudCover: null,
  wind: null,
  humidity: null,
  precipitation: null,
};

function describe(code: number | null): { label: string; emoji: string } {
  if (code === null) return { label: "—", emoji: "•" };
  if (code === 0) return { label: "Jasno", emoji: "☀️" };
  if (code === 1) return { label: "Prevažne jasno", emoji: "🌤️" };
  if (code === 2) return { label: "Polooblačno", emoji: "⛅" };
  if (code === 3) return { label: "Oblačno", emoji: "☁️" };
  if (code === 45 || code === 48) return { label: "Hmla", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { label: "Mrholenie", emoji: "🌦️" };
  if (code >= 61 && code <= 67) return { label: "Dážď", emoji: "🌧️" };
  if (code >= 71 && code <= 77) return { label: "Sneženie", emoji: "🌨️" };
  if (code >= 80 && code <= 82) return { label: "Prehánky", emoji: "🌦️" };
  if (code === 85 || code === 86) return { label: "Snehové prehánky", emoji: "🌨️" };
  if (code >= 95) return { label: "Búrka", emoji: "⛈️" };
  return { label: "—", emoji: "•" };
}

function tempClass(t: number | null): string {
  if (t === null) return "text-muted-foreground";
  if (t <= 0) return "text-sky-400";
  if (t <= 10) return "text-cyan-400";
  if (t <= 18) return "text-emerald-400";
  if (t <= 25) return "text-amber-400";
  if (t <= 32) return "text-orange-400";
  return "text-red-400";
}

const CURRENT_FIELDS =
  "temperature_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,relative_humidity_2m,precipitation";

function parseCurrent(c: Record<string, number> | undefined): Current {
  if (!c) return EMPTY;
  return {
    temperature: c["temperature_2m"] ?? null,
    apparent: c["apparent_temperature"] ?? null,
    weatherCode: c["weather_code"] ?? null,
    cloudCover: c["cloud_cover"] ?? null,
    wind: c["wind_speed_10m"] ?? null,
    humidity: c["relative_humidity_2m"] ?? null,
    precipitation: c["precipitation"] ?? null,
  };
}

function normalize(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

type SortKey = "name" | "temperature" | "cloudCover" | "wind";

export default function WeatherPanel() {
  const [rows, setRows] = useState<(City & Current)[]>(
    CITIES.map((c) => ({ ...c, ...EMPTY }))
  );
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [filter, setFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Obec | null>(null);
  const [selectedWx, setSelectedWx] = useState<Current | null>(null);
  const [loadingSel, setLoadingSel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const lats = CITIES.map((c) => c.lat).join(",");
        const lons = CITIES.map((c) => c.lon).join(",");
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=${CURRENT_FIELDS}&timezone=Europe%2FBratislava`
        );
        if (!res.ok) return;
        const json = await res.json();
        const arr = Array.isArray(json) ? json : [json];
        if (cancelled) return;
        setRows(CITIES.map((c, i) => ({ ...c, ...parseCurrent(arr[i]?.current) })));
        setUpdatedAt(new Date());
      } catch {
        /* ignore */
      }
    }
    load();
    const id = window.setInterval(load, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoadingSel(true);
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${selected.lat}&longitude=${selected.lon}&current=${CURRENT_FIELDS}&timezone=Europe%2FBratislava`
    )
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        setSelectedWx(parseCurrent(j?.current));
      })
      .catch(() => !cancelled && setSelectedWx(null))
      .finally(() => !cancelled && setLoadingSel(false));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const visible = useMemo(() => {
    const q = normalize(filter);
    const list = q
      ? rows.filter((r) => normalize(r.name).includes(q) || normalize(r.district).includes(q))
      : rows;
    const sorted = [...list].sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name, "sk");
      const av = a[sortKey] ?? -999;
      const bv = b[sortKey] ?? -999;
      return av - bv;
    });
    return sortAsc ? sorted : sorted.reverse();
  }, [rows, filter, sortKey, sortAsc]);

  function toggleSort(k: SortKey) {
    if (k === sortKey) setSortAsc((v) => !v);
    else {
      setSortKey(k);
      setSortAsc(k === "name");
    }
  }

  function SortHead({ k, label, className }: { k: SortKey; label: string; className?: string }) {
    return (
      <th className={className}>
        <button
          type="button"
          onClick={() => toggleSort(k)}
          className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
        >
          {label}
          {sortKey === k &&
            (sortAsc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
        </button>
      </th>
    );
  }

  return (
    <div className="space-y-8">
      {/* Vyhľadávanie obce */}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <label htmlFor="obec-search" className="mb-2 block text-sm font-medium">
          Vyhľadať obec alebo mesto
        </label>
        <div className="max-w-md">
          <ObecAutocomplete
            id="obec-search"
            value={query}
            onChange={(v) => {
              setQuery(v);
              if (!v) {
                setSelected(null);
                setSelectedWx(null);
              }
            }}
            onSelect={(o) => setSelected(o)}
            placeholder="Napíšte názov obce…"
          />
        </div>

        {selected && (
          <div className="mt-5 rounded-lg border border-border bg-background/60 p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">{selected.n}</h2>
                <p className="truncate text-xs text-muted-foreground">okres {selected.o}</p>
              </div>
              <div className="shrink-0 text-right">
                <div className={`text-3xl font-black ${tempClass(selectedWx?.temperature ?? null)}`}>
                  {loadingSel || selectedWx?.temperature == null
                    ? "—"
                    : `${Math.round(selectedWx.temperature)} °C`}
                </div>
                <div className="text-xs text-muted-foreground">
                  {describe(selectedWx?.weatherCode ?? null).emoji}{" "}
                  {describe(selectedWx?.weatherCode ?? null).label}
                </div>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[
                ["Pocitovo", selectedWx?.apparent, "°C"],
                ["Oblačnosť", selectedWx?.cloudCover, "%"],
                ["Vietor", selectedWx?.wind, "km/h"],
                ["Vlhkosť", selectedWx?.humidity, "%"],
              ].map(([label, val, unit]) => (
                <div key={String(label)} className="rounded-md bg-muted/40 px-3 py-2">
                  <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {label as string}
                  </dt>
                  <dd className="font-semibold">
                    {val == null ? "—" : `${Math.round(val as number)} ${unit as string}`}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {/* Tabuľka miest */}
      <section className="rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border p-4 sm:flex sm:justify-between">
          <h2 className="min-w-0 truncate text-lg font-semibold">Prehľad miest</h2>
          <div className="relative w-full max-w-[220px] shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrovať…"
              className="pl-8"
              aria-label="Filtrovať mestá"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <SortHead k="name" label="Mesto" className="px-4 py-3" />
                <SortHead k="temperature" label="Teplota" className="px-4 py-3" />
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Obloha
                </th>
                <SortHead k="cloudCover" label="Oblačnosť" className="px-4 py-3" />
                <SortHead k="wind" label="Vietor" className="hidden px-4 py-3 sm:table-cell" />
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const d = describe(r.weatherCode);
                return (
                  <tr key={r.name} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{r.name}</td>
                    <td className={`px-4 py-3 font-bold tabular-nums ${tempClass(r.temperature)}`}>
                      {r.temperature == null ? "—" : `${Math.round(r.temperature)} °C`}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="mr-1.5">{d.emoji}</span>
                      <span className="text-muted-foreground">{d.label}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">
                      {r.cloudCover == null ? "—" : `${Math.round(r.cloudCover)} %`}
                    </td>
                    <td className="hidden px-4 py-3 tabular-nums text-muted-foreground sm:table-cell">
                      {r.wind == null ? "—" : `${Math.round(r.wind)} km/h`}
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Žiadne mesto nezodpovedá filtru.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Zdroj: Open-Meteo
          {updatedAt ? ` · aktualizované ${updatedAt.toLocaleTimeString("sk-SK")}` : ""}
        </div>
      </section>
    </div>
  );
}
