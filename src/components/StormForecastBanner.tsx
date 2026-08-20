import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudLightning, X } from "lucide-react";
import { getStormForecast, type StormForecast } from "@/lib/storm-forecast.functions";

/** Pravdepodobnosť výskytu búrok — farby zodpovedajú legende na mape. */
const PROBABILITY = [
  { label: "Nízka", color: "#31d3e8" },
  { label: "Stredná", color: "#2438d8" },
  { label: "Vysoká", color: "#7b2a86" },
] as const;

/** Intenzita búrok — orámovanie zodpovedá legende na mape. */
const INTENSITY = [
  {
    label: "Nevýrazné",
    border: "#8b93c9",
    desc: "prechodne silnejšie zrážky, mierne zosilnenie vetra a krúpy do 2 cm",
  },
  {
    label: "Silné",
    border: "#f59e0b",
    desc: "intenzívnejšie zrážky, výraznejšie zosilnenie vetra a krúpy 2 – 5 cm",
  },
  {
    label: "Intenzívne",
    border: "#ef4444",
    desc: "výdatné zrážky, výrazné nárazy vetra a krúpy s priemerom aj viac ako 5 cm",
  },
] as const;

function formatRange(from: string | null, to: string | null): string | null {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("sk-SK", {
      day: "numeric",
      month: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  if (from && to) return `platí ${fmt(from)} – ${fmt(to)}`;
  if (from) return `platí od ${fmt(from)}`;
  if (to) return `platí do ${fmt(to)}`;
  return null;
}

/** Zobrazenie predpovede búrok v našom vizuáli (používa sa aj v náhľade v admine). */
export function StormForecastView({ value }: { value: StormForecast }) {
  const [zoom, setZoom] = useState(false);
  const range = formatRange(value.valid_from, value.valid_to);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card/60 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-gradient-hero px-4 py-3">
        <div className="flex items-center gap-2">
          <CloudLightning className="h-5 w-5 text-primary" />
          <h2 className="text-sm font-bold uppercase tracking-wider">Predpoveď búrok</h2>
        </div>
        {range && <span className="text-xs font-medium text-muted-foreground">{range}</span>}
      </div>

      <button
        type="button"
        onClick={() => setZoom(true)}
        className="block w-full cursor-zoom-in bg-background"
        aria-label="Zväčšiť mapu predpovede búrok"
      >
        <img
          src={value.image_url}
          alt="Mapa predpovede búrok nad Slovenskom"
          className="h-auto w-full"
          loading="lazy"
        />
      </button>

      <div className="space-y-3 px-4 py-4">
        {value.note && <p className="text-sm text-foreground">{value.note}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pravdepodobnosť výskytu
            </div>
            <ul className="mt-2 space-y-1.5">
              {PROBABILITY.map((p) => (
                <li key={p.label} className="flex items-center gap-2 text-sm">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-border/60"
                    style={{ background: p.color }}
                  />
                  {p.label}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Intenzita búrok
            </div>
            <ul className="mt-2 space-y-1.5">
              {INTENSITY.map((i) => (
                <li key={i.label} className="flex gap-2 text-sm">
                  <span
                    className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 bg-primary/30"
                    style={{ borderColor: i.border }}
                  />
                  <span>
                    <span className="font-semibold">{i.label}</span>
                    <span className="text-muted-foreground"> — {i.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="border-t border-border/60 pt-3 text-xs text-muted-foreground">
          Predpovedaná mapa vydaná združením Severe Weather Slovakia. Toto nie je oficiálne
          varovanie — oficiálne výstrahy nájdete na stránke SHMÚ.
        </p>
      </div>

      {zoom && (
        <div
          className="fixed inset-0 z-[3000] flex items-center justify-center bg-background/95 p-4"
          onClick={() => setZoom(false)}
          role="presentation"
        >
          <button
            type="button"
            aria-label="Zavrieť"
            onClick={() => setZoom(false)}
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={value.image_url}
            alt="Mapa predpovede búrok nad Slovenskom"
            className="max-h-full max-w-full rounded-lg"
          />
        </div>
      )}
    </div>
  );
}

/** Blok predpovede búrok na úvodnej stránke (zobrazí sa len ak ho admin zapne). */
export default function StormForecastBanner() {
  const fetchForecast = useServerFn(getStormForecast);
  const { data } = useQuery({
    queryKey: ["storm-forecast"],
    queryFn: () => fetchForecast(),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <StormForecastView value={data} />
    </section>
  );
}