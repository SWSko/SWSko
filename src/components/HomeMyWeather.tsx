import { useMemo } from "react";
import { okresToSlug } from "@/lib/okres-slug";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CloudLightning,
  Wind,
  Thermometer,
  MapPin,
  MessageSquareWarning,
} from "lucide-react";
import { getMyWeather } from "@/lib/my-weather.functions";
import { getProfile } from "@/lib/profiles.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useStationTrends } from "@/hooks/useStationTrends";
import TempTrend from "@/components/TempTrend";
import RainNowcast from "@/components/RainNowcast";
import { toKmh, WIND_LEVELS } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { fmtC } from "@/lib/format-num";

type Severity = "calm" | "watch" | "danger";

const SEVERITY_BAR: Record<Severity, string> = {
  calm: "bg-emerald-500/70",
  watch: "bg-amber-500/80",
  danger: "bg-destructive",
};

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = (aLat - bLat) * 111;
  const dLon = (aLon - bLon) * 111 * Math.cos((aLat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/** Osobný prehľad situácie v domovskom okrese prihláseného používateľa. */
/** Počasie v domovskom okrese. `embedded` = bez vlastného okraja (vnútri karty „Počasie pri tebe“). */
export default function HomeMyWeather({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useT();
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const fetchMy = useServerFn(getMyWeather);
  const fetchObs = useServerFn(getSkObservations);
  const trends = useStationTrends();

  const { data: profile } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
    staleTime: 10 * 60_000,
  });

  const okres = profile?.home_okres ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ["my-weather", okres],
    queryFn: () => fetchMy({ data: { okres: okres as string } }),
    enabled: !!okres,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60_000,
  });

  const { data: obs } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    enabled: !!okres,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const nearest = useMemo(() => {
    if (!data?.center || !obs?.length) return null;
    let best: { id: string; name: string; temp: number; km: number } | null = null;
    for (const s of obs) {
      if (typeof s.lat !== "number" || typeof s.lon !== "number") continue;
      const km = distanceKm(s.lat, s.lon, data.center.lat, data.center.lon);
      if (!best || km < best.km) best = { id: s.id, name: s.name, temp: s.temp, km };
    }
    return best;
  }, [data, obs]);

  if (!isAuthed) return null;

  if (!okres) {
    return (
      <section className={embedded ? "" : "mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6"}>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/40 px-4 py-3 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 text-primary" />
          {t("home.myWeather.setDistrict")}
          <Link to="/profil" className="font-semibold text-primary hover:underline">
            {t("home.myWeather.openProfile")}
          </Link>
        </div>
      </section>
    );
  }

  if (isLoading || !data) {
    return (
      <section className={embedded ? "" : "mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6"}>
        <div className="h-28 animate-pulse rounded-xl border border-border bg-card/40" />
      </section>
    );
  }

  const gustKmh = data.gust ? toKmh(data.gust.gust) : null;
  const severity: Severity =
    data.strikesHome >= 5 || (data.gust && data.gust.gust >= WIND_LEVELS.danger)
      ? "danger"
      : data.strikesHome > 0 ||
          data.strikesNear >= 5 ||
          data.reportCount > 0 ||
          (data.gust && data.gust.gust >= WIND_LEVELS.warning)
        ? "watch"
        : "calm";
  const severityLabel = {
    calm: t("home.myWeather.severity.calm"),
    watch: t("home.myWeather.severity.watch"),
    danger: t("home.myWeather.severity.danger"),
  }[severity];
  const sevBar = SEVERITY_BAR[severity];

  return (
    <section className={embedded ? "" : "mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6"}>
      <div className="flex flex-col gap-1">
        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="h-auto w-full justify-start gap-3 whitespace-normal rounded-lg px-4 py-4 text-left"
            >
              <MapPin className="h-5 w-5 shrink-0 text-primary" />
              <span>Zobraziť počasie v okrese {data.okres}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl gap-0 overflow-y-auto rounded-lg p-0">
            <div className={`h-1 w-full ${sevBar}`} aria-hidden />
            <div className="p-4">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 pr-8">
                <DialogTitle className="text-lg font-semibold leading-normal">
                  {t("home.myWeather.title", { okres: data.okres })}
                </DialogTitle>
                <DialogDescription className="text-xs font-medium text-muted-foreground">
                  {severityLabel}
                </DialogDescription>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile
                  icon={<CloudLightning className="h-4 w-4" />}
                  label={t("home.myWeather.storm")}
                  value={
                    data.strikesHome > 0
                      ? t("home.myWeather.strikesPer15min", { count: data.strikesHome })
                      : data.strikesNear > 0
                        ? t("home.myWeather.strikesNear", { count: data.strikesNear })
                        : t("home.myWeather.noStorm")
                  }
                  hint={
                    data.strikesHome > 0 && data.strikesNear > 0
                      ? t("home.myWeather.strikesNeighboring", { count: data.strikesNear })
                      : undefined
                  }
                  to="/blesky"
                />
                {gustKmh !== null && data.gust ? (
                  <Tile
                    icon={<Wind className="h-4 w-4" />}
                    label={t("home.strongestGust")}
                    value={`${gustKmh} km/h`}
                    hint={data.gust.station}
                    to="/vietor"
                  />
                ) : null}
                <Tile
                  icon={<MessageSquareWarning className="h-4 w-4" />}
                  label={t("home.myWeather.reports")}
                  value={
                    data.reportCount > 0
                      ? t("home.myWeather.activeReports", { count: data.reportCount })
                      : t("home.myWeather.noReports")
                  }
                  hint={
                    data.lastReport
                      ? `${styleForJav(data.lastReport.typ).emoji} ${data.lastReport.typ} — ${data.lastReport.lokalita}`
                      : undefined
                  }
                  to="/hlasenia"
                />
                {nearest ? (
                  <Tile
                    icon={<Thermometer className="h-4 w-4" />}
                    label={t("home.myWeather.temperature")}
                    value={`${fmtC(nearest.temp)}`}
                    hint={nearest.name}
                    to="/pocasie"
                    extra={<TempTrend delta={trends[nearest.id]} compact />}
                  />
                ) : null}
              </div>

              <div className="mt-3">
                <RainNowcast okres={data.okres} />
              </div>

              <div className="mt-3 text-right">
                <Link
                  to="/pocasie/$okres"
                  params={{ okres: okresToSlug(data.okres) }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {t("home.myWeather.fullOverview", { okres: data.okres })}
                </Link>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        <Button
          asChild
          variant="outline"
          className="mt-2 h-auto w-full justify-start gap-3 whitespace-normal rounded-lg px-4 py-4 text-left"
        >
          <Link to="/pocasie/$okres" params={{ okres: okresToSlug(okres) }}>
            <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
            <span>Predpoveď pre okres {data.okres}</span>
          </Link>
        </Button>
        <p className="px-1 text-[11px] text-muted-foreground">
          {t("home.myWeather.fromProfileDistrict")}
        </p>
      </div>
    </section>
  );
}

function Tile({
  icon,
  label,
  value,
  hint,
  to,
  extra,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string | undefined;
  to: "/blesky" | "/vietor" | "/hlasenia" | "/pocasie";
  extra?: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="rounded-lg border border-border/60 bg-background/40 p-3 transition-colors hover:border-primary/60"
    >
      <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        {icon}
        {label}
      </span>
      <p className="mt-1 flex items-center gap-1.5 text-base font-semibold text-foreground">
        {value}
        {extra}
      </p>
      {hint ? <p className="truncate text-xs text-muted-foreground">{hint}</p> : null}
    </Link>
  );
}
