import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { CloudRain, MapPin, Thermometer, Wind, Zap } from "lucide-react";
import { getDistrictForecast } from "@/lib/district-forecast.functions";
import { getMyWeather } from "@/lib/my-weather.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { slugToOkres, okresToSlug } from "@/lib/okres-slug";
import { districtCenter } from "@/lib/district-centers";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { toKmh } from "@/lib/wind-constants";
import { DataError, LoadingState } from "@/components/DataState";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

export const Route = createFileRoute("/okres/$okres")({
  beforeLoad: ({ params }) => {
    if (!slugToOkres(params.okres)) throw notFound();
  },
  head: ({ params }) => {
    const name = slugToOkres(params.okres) ?? params.okres;
    const title = `Počasie okres ${name} — aktuálne údaje a predpoveď | SWS`;
    const desc = `Aktuálna teplota, vietor, blesky a hlásenia v okrese ${name} plus predpoveď na 3 dni z viacerých modelov.`;
    const url = `https://swsko.sk/okres/${params.okres}`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: OkresPage,
});

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    timeZone: "Europe/Bratislava",
    weekday: "short",
    day: "numeric",
    month: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function median(values: number[]): number | null {
  const v = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

function OkresPage() {
  const { okres: slug } = Route.useParams();
  const okres = slugToOkres(slug)!;
  usePageView("page", `okres-${slug}`);

  const fetchForecast = useServerFn(getDistrictForecast);
  const fetchMy = useServerFn(getMyWeather);
  const fetchObs = useServerFn(getSkObservations);

  const forecast = useQuery({
    queryKey: ["district-forecast", okres],
    queryFn: () => fetchForecast({ data: { okres } }),
    staleTime: 30 * 60_000,
  });

  const my = useQuery({
    queryKey: ["my-weather", okres],
    queryFn: () => fetchMy({ data: { okres } }),
    staleTime: 5 * 60_000,
  });

  const obs = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    staleTime: 10 * 60_000,
  });

  const center = districtCenter(okres);

  const nearest = useMemo(() => {
    if (!center || !obs.data?.length) return null;
    let best: { name: string; temp: number; km: number } | null = null;
    for (const s of obs.data) {
      if (typeof s.lat !== "number" || typeof s.lon !== "number") continue;
      if (isExcludedFromTemp(s.name)) continue;
      const dLat = (s.lat - center.lat) * 111;
      const dLon = (s.lon - center.lon) * 111 * Math.cos((center.lat * Math.PI) / 180);
      const km = Math.hypot(dLat, dLon);
      if (!best || km < best.km) best = { name: s.name, temp: s.temp, km };
    }
    return best;
  }, [center, obs.data]);

  const days = useMemo(() => {
    const f = forecast.data;
    if (!f) return [];
    return f.dates.slice(0, 3).map((date, i) => {
      const cells = f.models.map((m) => m.days[i]).filter(Boolean);
      return {
        date,
        tempMax: median(cells.map((c) => c!.tempMax ?? NaN)),
        tempMin: median(cells.map((c) => c!.tempMin ?? NaN)),
        precipProb: median(cells.map((c) => c!.precipProb ?? NaN)),
        stormChance: median(cells.map((c) => c!.stormChance ?? NaN)),
        gustMax: median(cells.map((c) => c!.gustMax ?? NaN)),
      };
    });
  }, [forecast.data]);

  const gustKmh = my.data?.gust ? Math.round(toKmh(my.data.gust.gust)) : null;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <nav className="mb-3 text-xs text-muted-foreground">
        <Link to="/okres" className="hover:underline">
          Okresy
        </Link>{" "}
        / <span>{okres}</span>
      </nav>

      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MapPin className="h-5 w-5 text-primary" aria-hidden />
        Počasie okres {okres}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Aktuálne merania, blesky, nárazy vetra a hlásenia z okresu {okres} spolu s predpoveďou na
        najbližšie tri dni.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Thermometer className="h-3.5 w-3.5 text-orange-400" aria-hidden /> Najbližšia stanica
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {nearest ? `${nearest.temp.toFixed(1)} °C` : "—"}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">{nearest?.name ?? "nedostupné"}</p>
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-amber-400" aria-hidden /> Blesky (okolie)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">{my.data?.strikesHome ?? 0}</p>
          <p className="text-[11px] text-muted-foreground">
            v susedstve {my.data?.strikesNear ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Wind className="h-3.5 w-3.5 text-emerald-400" aria-hidden /> Náraz vetra
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {gustKmh ? `${gustKmh} km/h` : "—"}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {my.data?.gust?.station ?? "bez záznamu"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CloudRain className="h-3.5 w-3.5 text-sky-400" aria-hidden /> Hlásenia
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">{my.data?.reportCount ?? 0}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {my.data?.lastReport ? my.data.lastReport.typ : "za posledných 45 min"}
          </p>
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold">Predpoveď na 3 dni</h2>
      {forecast.isLoading ? (
        <LoadingState label="Načítavam predpoveď…" />
      ) : forecast.isError || days.length === 0 ? (
        <DataError description="Predpovedné modely sú momentálne nedostupné. Skúste to o chvíľu znova." />
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {days.map((d) => (
            <div key={d.date} className="rounded-xl border border-border bg-card/60 p-4">
              <p className="text-sm font-semibold capitalize">{dayLabel(d.date)}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {d.tempMax !== null ? `${Math.round(d.tempMax)} °C` : "—"}
                <span className="ml-2 text-sm font-medium text-muted-foreground">
                  {d.tempMin !== null ? `${Math.round(d.tempMin)} °C` : ""}
                </span>
              </p>
              <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                <li>Zrážky: {d.precipProb !== null ? `${Math.round(d.precipProb)} %` : "—"}</li>
                <li>Búrky: {d.stormChance !== null ? `${Math.round(d.stormChance)} %` : "—"}</li>
                <li>Nárazy: {d.gustMax !== null ? `${Math.round(d.gustMax)} km/h` : "—"}</li>
              </ul>
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Hodnoty sú stredom z modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE.{" "}
        <Link
          to="/predpoved-okresy"
          search={{ okres }}
          className="font-semibold text-primary hover:underline"
        >
          Porovnať jednotlivé modely
        </Link>
      </p>

      <div className="mt-6">
        <ShareButtons
          title={`Počasie okres ${okres} — SWS`}
          url={`https://swsko.sk/okres/${okresToSlug(okres)}`}
        />
      </div>
    </main>
  );
}
