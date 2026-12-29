import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CloudLightning, MapPin, Pencil, TriangleAlert, Wind } from "lucide-react";
import DistrictPicker from "@/components/DistrictPicker";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getProfile } from "@/lib/profiles.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { getMyWeather } from "@/lib/my-weather.functions";
import { getDistrictWarnings } from "@/lib/district-warnings.functions";
import { JAV_ORDER, JAVS, levelColors, levelLabels } from "@/lib/district-warnings";
import { fetchIconDistricts } from "@/lib/district-forecast.data";
import { fetchObecForecast } from "@/lib/obec-forecast";
import { readPlace, rememberPlace, type Place } from "@/lib/last-place";
import { okresToSlug } from "@/lib/okres-slug";
import { toKmh, WIND_LEVELS } from "@/lib/wind-constants";
import { fmtC } from "@/lib/format-num";

/** Miesto na úvode: posledné vybrané v tomto prehliadači, inak obec alebo okres z profilu. */
function useHomePlace(): [Place | null, (p: Place) => void, boolean] {
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
    staleTime: 10 * 60_000,
  });
  const [local, setLocal] = useState<Place | null>(null);
  useEffect(() => setLocal(readPlace()), []);
  const set = (p: Place) => {
    setLocal(p);
    rememberPlace(p.okres, p.obec);
  };
  // ručne zvolený okres má prednosť pred profilom (návštevník si ho práve zmenil)
  // okresné mesto má úplnejšiu predpoveď na stránke okresu
  const obec =
    profile?.home_obec && profile.home_obec !== profile.home_okres ? profile.home_obec : null;
  const home = profile?.home_okres ? { okres: profile.home_okres, obec } : null;
  return [local ?? home, set, isAuthed && isLoading];
}

function bratislavaDate(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
}

function dayIcon(precip: number, snow: number): string {
  if (snow >= 1) return "🌨️";
  if (precip >= 5) return "🌧️";
  if (precip >= 0.5) return "🌦️";
  return "🌤️";
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = (aLat - bLat) * 111;
  const dLon = (aLon - bLon) * 111 * Math.cos((aLat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/** Navrchu úvodu: počasie v „mojom“ okrese – teraz, dnes, zajtra, zrážky na 2 h a upozornenia. */
export default function HomeDistrictCard() {
  const [place, setPlace, waiting] = useHomePlace();
  const okres = place?.okres ?? null;
  const [editing, setEditing] = useState(false);

  if (waiting)
    return (
      <Shell>
        <div className="h-24 animate-pulse rounded-lg bg-card/40" />
      </Shell>
    );

  if (!okres || editing) {
    return (
      <Shell>
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <MapPin className="h-4 w-4 text-primary" aria-hidden />
          {okres ? "Zmeniť miesto" : "Počasie pre tvoje miesto"}
        </p>
        <DistrictPicker
          country="SK"
          okres={okres}
          obec={place?.obec}
          onChange={(o) => {
            setPlace({ okres: o, obec: null });
            setEditing(false);
          }}
          onObecChange={(obec, o) => {
            setPlace({ okres: o, obec });
            setEditing(false);
          }}
        />
        {!okres ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Napíš obec alebo okres – zapamätáme si ho v tomto prehliadači, bez prihlásenia.
          </p>
        ) : null}
      </Shell>
    );
  }
  return (
    <DistrictSummary okres={okres} obec={place?.obec ?? null} onEdit={() => setEditing(true)} />
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-label="Počasie v tvojom okrese"
      className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6"
    >
      <div className="rounded-2xl border border-border bg-card/60 p-3 sm:p-4">{children}</div>
    </section>
  );
}

function DistrictSummary({
  okres,
  obec,
  onEdit,
}: {
  okres: string;
  obec: string | null;
  onEdit: () => void;
}) {
  const fetchObs = useServerFn(getSkObservations);
  const fetchMy = useServerFn(getMyWeather);
  const fetchWarnings = useServerFn(getDistrictWarnings);

  const { data: obs } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });
  const { data: my } = useQuery({
    queryKey: ["my-weather", okres],
    queryFn: () => fetchMy({ data: { okres } }),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const { data: warnings } = useQuery({
    queryKey: ["district-warnings"],
    queryFn: () => fetchWarnings(),
    refetchInterval: 5 * 60_000,
  });
  // ICON-EU pre okresné mestá – rovnaký zdroj ako textová predpoveď okresu
  const { data: icon } = useQuery({
    queryKey: ["icon-districts"],
    queryFn: () => fetchIconDistricts(),
    enabled: !obec,
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });
  const { data: obecIcon } = useQuery({
    queryKey: ["obec-forecast", "icon-eu", okres, obec],
    queryFn: () => fetchObecForecast("icon-eu", okres, obec!),
    enabled: !!obec,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  const now = useMemo(() => {
    const c = (obec && obecIcon?.at) || my?.center;
    if (!c || !obs?.length) return null;
    let best: { name: string; temp: number; km: number } | null = null;
    for (const s of obs) {
      if (typeof s.lat !== "number" || typeof s.lon !== "number") continue;
      const km = distanceKm(s.lat, s.lon, c.lat, c.lon);
      if (!best || km < best.km) best = { name: s.name, temp: s.temp, km };
    }
    return best && best.km < 40 ? best : null;
  }, [my, obs, obec, obecIcon]);

  const days = useMemo(() => {
    const d = (obec ? obecIcon?.days : icon?.districts.find((x) => x.name === okres)?.days) ?? [];
    const pick = (date: string) => d.find((x) => x.date === date) ?? null;
    const today = pick(bratislavaDate(0));
    // večer už model dnešok nemusí mať – vtedy zajtra a pozajtra
    if (!today && d.length)
      return [
        ["Zajtra", pick(bratislavaDate(1))],
        ["Pozajtra", pick(bratislavaDate(2))],
      ] as const;
    return [
      ["Dnes", today],
      ["Zajtra", pick(bratislavaDate(1))],
    ] as const;
  }, [icon, okres, obec, obecIcon]);

  // A5: upozornenia pre tento okres – zverejnené SWS + automatické (blesky, nárazy)
  const alerts = useMemo(() => {
    const out: Array<{ key: string; text: string; color: string; to: string }> = [];
    if (warnings?.published !== false) {
      for (const jav of JAV_ORDER) {
        const layer = warnings?.layers[jav];
        const lvl = layer?.districts[okres];
        if (!layer || !lvl) continue;
        const label = levelLabels(jav, layer)[lvl - 1] ?? `stupeň ${lvl}`;
        const text =
          jav === "burky"
            ? `Upozornenie SWS: búrky – pravdepodobnosť ${label.toLowerCase()}`
            : `Upozornenie SWS: ${JAVS[jav].label.toLowerCase()} – ${label}`;
        out.push({ key: jav, text, color: levelColors(jav, layer)[lvl - 1] ?? "#f59e0b", to: "/" });
      }
    }
    if (my && my.strikesHome >= 5) {
      out.push({
        key: "blesky",
        text: `Búrka v okrese – ${my.strikesHome} výbojov za 15 minút`,
        color: "#a78bfa",
        to: "/blesky",
      });
    }
    if (my?.gust && my.gust.gust >= WIND_LEVELS.warning) {
      out.push({
        key: "vietor",
        text: `Silný vietor – náraz ${toKmh(my.gust.gust)} km/h (${my.gust.station})`,
        color: my.gust.gust >= WIND_LEVELS.danger ? "#ef4444" : "#2dd4bf",
        to: "/vietor",
      });
    }
    return out;
  }, [warnings, my, okres]);

  return (
    <Shell>
      {alerts.length ? (
        <ul
          className="-mx-3 -mt-3 mb-3 overflow-hidden rounded-t-2xl sm:-mx-4 sm:-mt-4"
          aria-label="Upozornenia pre okres"
        >
          {alerts.map((a) => (
            <li key={a.key}>
              <Link
                to={a.to}
                hash={a.to === "/" ? "sws-warnings" : undefined}
                className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white sm:px-4"
                style={{ background: `color-mix(in srgb, ${a.color} 78%, #000)` }}
              >
                {a.key === "blesky" ? (
                  <CloudLightning className="h-4 w-4 shrink-0" aria-hidden />
                ) : a.key === "vietor" ? (
                  <Wind className="h-4 w-4 shrink-0" aria-hidden />
                ) : (
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <span className="min-w-0 flex-1">{a.text}</span>
                <ArrowRight className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden />
            <span className="truncate">{obec ? `${obec} · okres ${okres}` : `Okres ${okres}`}</span>
          </p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">
              {now ? fmtC(now.temp) : "–"}
            </span>
            {now ? (
              <span className="truncate text-xs text-muted-foreground">teraz · {now.name}</span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <Pencil className="h-3 w-3" aria-hidden />
          Zmeniť
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        {days.map(([label, d]) => (
          <div
            key={label}
            className="rounded-lg border border-border/60 bg-background/40 px-3 py-2"
          >
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
            {d ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                <span aria-hidden>{dayIcon(d.precip, d.snow)}</span>
                <span className="tabular-nums">
                  {Math.round(d.tmax)}° / {Math.round(d.tmin)}°
                </span>
                {d.precip >= 0.5 ? (
                  <span className="text-xs font-medium text-sky-300">
                    {d.snow >= 1 ? `${Math.round(d.snow)} cm` : `${Math.round(d.precip)} mm`}
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="mt-0.5 text-sm text-muted-foreground">–</p>
            )}
          </div>
        ))}
      </div>

      <Link
        {...(obec
          ? {
              to: "/pocasie/$okres/$obec" as const,
              params: { okres: okresToSlug(okres), obec: okresToSlug(obec) },
            }
          : { to: "/pocasie/$okres" as const, params: { okres: okresToSlug(okres) } })}
        className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        {obec ? "Predpoveď hodinu po hodine" : "Predpoveď na 7 dní"}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </Shell>
  );
}
