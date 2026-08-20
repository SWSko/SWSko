import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudLightning, X } from "lucide-react";
import { getStormForecast, type StormForecast } from "@/lib/storm-forecast.functions";
import { cutoutMapFromImage } from "@/lib/image-cutout";

function formatRange(from: string | null, to: string | null): string | null {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("sk-SK", {
      timeZone: "Europe/Bratislava",
      day: "numeric",
      month: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  if (from && to) return `platí ${fmt(from)} – ${fmt(to)} h`;
  if (from) return `platí od ${fmt(from)} h`;
  if (to) return `platí do ${fmt(to)} h`;
  return null;
}

/** Zobrazenie predpovede búrok v našom vizuáli (používa sa aj v náhľade v admine). */
export function StormForecastView({ value }: { value: StormForecast }) {
  const [zoom, setZoom] = useState(false);
  const [cutout, setCutout] = useState<string | null>(null);
  const range = formatRange(value.valid_from, value.valid_to);

  useEffect(() => {
    let active = true;
    setCutout(null);
    if (!value.image_url) return;
    cutoutMapFromImage(value.image_url).then((url) => {
      if (active) setCutout(url);
    });
    return () => {
      active = false;
    };
  }, [value.image_url]);

  const shown = cutout ?? value.image_url;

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
        className="block w-full cursor-zoom-in bg-gradient-hero px-3 py-4"
        aria-label="Zväčšiť mapu predpovede búrok"
      >
        <img
          src={shown}
          alt="Mapa predpovede búrok nad Slovenskom"
          className="mx-auto h-auto w-full max-w-2xl drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
          loading="lazy"
        />
      </button>

      <div className="space-y-3 px-4 py-4">
        {value.note && <p className="text-sm text-foreground">{value.note}</p>}
        <div className="grid gap-4 border-t border-border/60 pt-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Pravdepodobnosť výskytu
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium">
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-storm-low" />Nízka</span>
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-storm-medium" />Stredná</span>
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-storm-high" />Vysoká</span>
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Intenzita búrok
            </h3>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p><strong className="text-foreground">Nevýrazné búrky</strong> – prechodne silnejšie zrážky, mierne zosilnenie vetra a krúpy do 2 cm</p>
              <p><strong className="text-storm-strong">Silné búrky</strong> – intenzívnejšie zrážky, výraznejšie zosilnenie vetra a krúpy do 2 až 5 cm</p>
              <p><strong className="text-storm-intense">Intenzívne búrky</strong> – výdatné zrážky, výrazné nárazy vetra a krúpy s priemerom aj viac ako 5 cm</p>
            </div>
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
            src={shown}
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
