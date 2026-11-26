import { useMemo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronRight,
  CloudRain,
  CloudSun,
  LocateFixed,
  MapPin,
  Plus,
  Radar,
  Snowflake,
  Thermometer,
  Wind,
  Zap,
} from "lucide-react";
import { getSkObservations } from "@/lib/observations.functions";
import { getDayRecords } from "@/lib/day-records.functions";
import { listReports } from "@/lib/reports.functions";
import { listPublishedForecasts } from "@/lib/forecasts.functions";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { plausibleSnowStations } from "@/lib/snow";
import { toKmh } from "@/lib/wind-constants";

const fmt = (n: number) => n.toFixed(1).replace(".", ",");

function Tile({
  to,
  hash,
  icon,
  tint,
  title,
  children,
}: {
  to: string;
  hash?: string;
  icon: ReactNode;
  tint: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      hash={hash}
      className="group relative flex min-h-[92px] items-start gap-3 rounded-2xl border border-border bg-card/60 p-4 transition hover:-translate-y-0.5 hover:border-primary"
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tint}`}>{icon}</span>
      <span className="min-w-0 pr-5">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{children}</span>
      </span>
      <ChevronRight className="absolute right-3 top-3.5 h-5 w-5 text-muted-foreground transition group-hover:text-primary" />
    </Link>
  );
}

function NowCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card/60 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-bold tabular-nums sm:text-2xl">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

/** Úvod ako rozcestník: súhrn „práve teraz", hlavné akcie a dlaždice na podstránky s mapami. */
export default function HomeHub() {
  const fetchObs = useServerFn(getSkObservations);
  const fetchRecords = useServerFn(getDayRecords);
  const { data: obs = [] } = useQuery({ queryKey: ["sk-observations"], queryFn: () => fetchObs(), refetchInterval: 10 * 60_000 });
  const { data: records } = useQuery({ queryKey: ["day-records"], queryFn: () => fetchRecords(), refetchInterval: 10 * 60_000 });
  const { data: reports = [] } = useQuery({
    queryKey: ["reports", "sk"],
    queryFn: () => listReports({ data: { country: "SK" } }),
    refetchInterval: 60_000,
  });
  const { data: forecasts = [] } = useQuery({ queryKey: ["forecasts", "published"], queryFn: () => listPublishedForecasts() });

  const s = useMemo(() => {
    const shmu = obs.filter((r) => r.source === "SHMÚ");
    const lowland = shmu.filter((r) => !isExcludedFromTemp(r.name));
    const warm = [...lowland].sort((a, b) => b.temp - a.temp)[0];
    const cold = [...lowland].sort((a, b) => a.temp - b.temp)[0];
    const gust = [...shmu].filter((r) => r.gust != null).sort((a, b) => (b.gust ?? 0) - (a.gust ?? 0))[0];
    const snow = plausibleSnowStations(
      shmu
        .filter((r) => r.snow != null && r.lat != null && r.lon != null)
        .map((r) => ({ name: r.name, lat: r.lat as number, lon: r.lon as number, depth: r.snow as number })),
    ).sort((a, b) => b.depth - a.depth);
    return { warm, cold, gust, snow, count: shmu.length };
  }, [obs]);

  const latestForecast = forecasts[0];
  const humanReports = reports.filter((r) => !r.is_auto);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6" aria-label="Prehľad">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <NowCard label="Najteplejšie" value={s.warm ? `${fmt(s.warm.temp)} °C` : "–"} sub={s.warm?.name ?? ""} />
        <NowCard label="Najchladnejšie" value={s.cold ? `${fmt(s.cold.temp)} °C` : "–"} sub={s.cold?.name ?? ""} />
        {s.snow[0] ? (
          <NowCard label="Najviac snehu" value={`${Math.round(s.snow[0].depth)} cm`} sub={s.snow[0].name} />
        ) : (
          <NowCard label="Najsilnejší náraz" value={s.gust?.gust != null ? `${toKmh(s.gust.gust)} km/h` : "–"} sub={s.gust?.name ?? ""} />
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
        <Link
          to="/hlasenia"
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-gradient-primary font-semibold text-primary-foreground shadow-glow"
        >
          <Plus className="h-5 w-5" /> Nahlásiť počasie
        </Link>
        <Link
          to="/snehova-pokryvka"
          search={{ nahlasit: true }}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-sky-400/60 bg-sky-400/10 font-semibold"
        >
          <Snowflake className="h-5 w-5 text-sky-300" /> Nahlásiť sneh
        </Link>
      </div>

      <h2 className="mb-3 mt-6 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Mapy a merania</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Tile to="/pocasie" icon={<Thermometer className="h-5 w-5" />} tint="bg-orange-500/15 text-orange-400" title="Teploty">
          {s.warm && s.cold ? `${fmt(s.warm.temp)} °C až ${fmt(s.cold.temp)} °C · ${s.count} staníc` : "Merania staníc SHMÚ"}
        </Tile>
        <Tile to="/radar" icon={<Radar className="h-5 w-5" />} tint="bg-sky-500/15 text-sky-400" title="Radar">
          Kde práve prší alebo sneží
        </Tile>
        <Tile to="/zrazky" icon={<CloudRain className="h-5 w-5" />} tint="bg-emerald-500/15 text-emerald-400" title="Zrážky">
          Radar a úhrny zo staníc za 1–48 h
        </Tile>
        <Tile to="/vietor" icon={<Wind className="h-5 w-5" />} tint="bg-teal-500/15 text-teal-300" title="Vietor">
          {s.gust?.gust != null ? `Najsilnejší náraz ${toKmh(s.gust.gust)} km/h · ${s.gust.name}` : "Nárazy vetra zo staníc"}
        </Tile>
        <Tile to="/blesky" icon={<Zap className="h-5 w-5" />} tint="bg-yellow-400/15 text-yellow-300" title="Blesky">
          {records ? `Dnes ${records.strikes} výbojov na Slovensku` : "Živé výboje"}
        </Tile>
        <Tile to="/hlasenia" icon={<MapPin className="h-5 w-5" />} tint="bg-fuchsia-500/15 text-fuchsia-300" title="Hlásenia">
          {humanReports.length ? `${humanReports.length} hlásení od ľudí za 45 min` : "Čo hlásia ľudia z celého Slovenska"}
        </Tile>
        <Tile to="/snehova-pokryvka" icon={<Snowflake className="h-5 w-5" />} tint="bg-blue-500/15 text-blue-300" title="Snehová pokrývka">
          {s.snow.length ? `${s.snow.length} staníc so snehom · najviac ${Math.round(s.snow[0]!.depth)} cm` : "Merania staníc a hlásenia ľudí"}
        </Tile>
        <Tile to="/predpovede" icon={<CloudSun className="h-5 w-5" />} tint="bg-indigo-500/15 text-indigo-300" title="Predpovede">
          {latestForecast ? latestForecast.title : "Predpovede SWS a po okresoch"}
        </Tile>
        <Tile to="/" hash="tu-a-teraz" icon={<LocateFixed className="h-5 w-5" />} tint="bg-slate-500/20 text-slate-300" title="Tu a teraz">
          Počasie podľa tvojej polohy
        </Tile>
      </div>
    </section>
  );
}
