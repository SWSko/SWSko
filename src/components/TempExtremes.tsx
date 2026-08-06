import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";

type City = { name: string; lat: number; lon: number };

const CITIES: City[] = [
  { name: "Bratislava", lat: 48.148, lon: 17.107 },
  { name: "Trnava", lat: 48.377, lon: 17.588 },
  { name: "Nitra", lat: 48.308, lon: 18.087 },
  { name: "Nové Zámky", lat: 47.987, lon: 18.164 },
  { name: "Trenčín", lat: 48.895, lon: 18.044 },
  { name: "Piešťany", lat: 48.594, lon: 17.827 },
  { name: "Žilina", lat: 49.223, lon: 18.74 },
  { name: "Martin", lat: 49.066, lon: 18.923 },
  { name: "Ružomberok", lat: 49.077, lon: 19.305 },
  { name: "Banská Bystrica", lat: 48.736, lon: 19.146 },
  { name: "Zvolen", lat: 48.574, lon: 19.126 },
  { name: "Lučenec", lat: 48.331, lon: 19.665 },
  { name: "Poprad", lat: 49.056, lon: 20.298 },
  { name: "Liptovský Mikuláš", lat: 49.083, lon: 19.62 },
  { name: "Prešov", lat: 48.997, lon: 21.239 },
  { name: "Bardejov", lat: 49.292, lon: 21.276 },
  { name: "Košice", lat: 48.716, lon: 21.262 },
  { name: "Michalovce", lat: 48.755, lon: 21.918 },
];

type Reading = { name: string; temp: number };

export default function TempExtremes() {
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const url =
          "https://api.open-meteo.com/v1/forecast?latitude=" +
          CITIES.map((c) => c.lat).join(",") +
          "&longitude=" +
          CITIES.map((c) => c.lon).join(",") +
          "&current=temperature_2m&timezone=Europe%2FBratislava";
        const res = await fetch(url);
        const json = await res.json();
        const arr = Array.isArray(json) ? json : [json];
        const out: Reading[] = [];
        arr.forEach((item: any, i: number) => {
          const t = item?.current?.temperature_2m;
          const city = CITIES[i];
          if (typeof t === "number" && city) out.push({ name: city.name, temp: t });
        });
        if (!cancelled) {
          setReadings(out);
          setUpdated(new Date());
        }
      } catch {
        if (!cancelled) setReadings([]);
      }
    }
    load();
    const id = setInterval(load, 10 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const sorted = readings ? [...readings].sort((a, b) => b.temp - a.temp) : [];
  const max = sorted[0];
  const min = sorted[sorted.length - 1];

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Aktuálne teploty na Slovensku
        </h2>
        {updated && (
          <p className="text-xs text-muted-foreground">
            aktualizované{" "}
            {updated.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })}
          </p>
        )}
      </div>

      {!readings ? (
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Načítavam údaje…
        </div>
      ) : !max || !min ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Údaje o teplote sa nepodarilo načítať.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <ArrowUp className="h-4 w-4 text-orange-400" />
              Najvyššia teplota
            </div>
            <p className="mt-3 text-4xl font-extrabold text-orange-400">
              {Math.round(max.temp)}°C
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{max.name}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <ArrowDown className="h-4 w-4 text-sky-400" />
              Najnižšia teplota
            </div>
            <p className="mt-3 text-4xl font-extrabold text-sky-400">
              {Math.round(min.temp)}°C
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{min.name}</p>
          </div>
        </div>
      )}
    </section>
  );
}
