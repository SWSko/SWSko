import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellRingIcon } from "lucide-react";
import { BarList, Card, Kpi, StatsPage } from "@/components/admin/StatsBits";
import { getPushStats } from "@/lib/stats.functions";

export const Route = createFileRoute("/_authenticated/admin/upozornenia-statistika")({
  component: PushStatsPage,
  head: () => ({
    meta: [
      { title: "Prehľad upozornení | Administrácia" },
      {
        name: "description",
        content: "Koľko zariadení odoberá upozornenia, čo majú zapnuté a kam odišli.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

const PREF_LABEL: Record<string, string> = {
  notif_storm: "Búrky v mojom okrese",
  notif_storm_all: "Búrky na celom území",
  notif_wind: "Silný vietor",
  notif_rain_nowcast: "Blížiace sa zrážky",
  notif_frost: "Mráz",
  notif_report: "Hlásenia od ľudí",
  notif_flash: "Flash správy",
  notif_forecast: "Nové predpovede",
  notif_article: "Nové aktuality",
};
const KIND_LABEL: Record<string, string> = {
  nowcast: "Blížiace sa zrážky",
  storm: "Búrka",
  frost: "Mráz",
  quake: "Zemetrasenie",
  wind: "Silný vietor",
  "wind-danger": "Nebezpečný vietor",
  rain: "Dážď",
  heat: "Horúčava",
};
const BELL_LABEL: Record<string, string> = {
  storm: "Búrky",
  wind: "Vietor",
  forecast: "Predpovede",
  article: "Aktuality",
  flash: "Flash správy",
  report: "Hlásenia",
};
const COUNTRY_LABEL: Record<string, string> = {
  SK: "Slovensko",
  CZ: "Česko",
  AT: "Rakúsko",
  PL: "Poľsko",
  HU: "Maďarsko",
};

function PushStatsPage() {
  const fetchStats = useServerFn(getPushStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["push-stats"],
    queryFn: () => fetchStats(),
    staleTime: 2 * 60_000,
  });
  const since = data?.targetedFrom
    ? new Date(data.targetedFrom).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <StatsPage
      icon={BellRingIcon}
      title="Prehľad upozornení"
      desc="Koľko zariadení dostáva upozornenia do mobilu, čo majú ľudia zapnuté a kam upozornenia naposledy odišli."
      loading={isLoading}
      error={!!error}
    >
      {data && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Zariadenia s upozorneniami"
              value={data.total}
              hint={`+${data.new7} za 7 dní, +${data.new30} za 30 dní`}
            />
            <Kpi
              label="Prihlásení ľudia"
              value={data.users}
              hint={`na ${data.signedIn} zariadeniach`}
            />
            <Kpi
              label="Bez prihlásenia"
              value={data.anonymous}
              hint="dostávajú len všeobecné správy"
            />
            <Kpi label="Tichý režim" value={data.quiet} hint="majú nastavené nočné hodiny" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title={`Čo majú prihlásení zapnuté (z ${data.users})`}>
              <BarList
                rows={data.prefs
                  .map((p) => ({ label: PREF_LABEL[p.key] ?? p.key, value: p.n }))
                  .sort((a, b) => b.value - a.value)}
                empty="Zatiaľ nikto prihlásený neodoberá upozornenia."
              />
            </Card>
            <Card title="Krajiny, z ktorých chcú upozornenia">
              <BarList
                rows={data.countries.map((c) => ({
                  label: COUNTRY_LABEL[c.code] ?? c.code,
                  value: c.n,
                }))}
                empty="Bez údajov."
              />
            </Card>
          </div>

          <Card title="Kde odberatelia bývajú (domovský okres v profile)" className="mt-4">
            <BarList
              rows={data.okresy.slice(0, 20).map((o) => ({ label: o.okres, value: o.n }))}
              empty="Nikto z odberateľov nemá vyplnený okres."
            />
            <p className="mt-3 text-xs text-muted-foreground">
              {data.noOkres > 0
                ? `${data.noOkres} prihlásených odberateľov nemá domovský okres – upozornenia viazané na miesto dostanú len podľa obľúbených miest.`
                : "Všetci prihlásení odberatelia majú vyplnený domovský okres."}
            </p>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Upozornenia v zvončeku za 24 hodín">
              <BarList
                rows={data.bell24.map((b) => ({ label: BELL_LABEL[b.type] ?? b.type, value: b.n }))}
                empty="Za posledných 24 hodín nevzniklo žiadne upozornenie."
              />
            </Card>
            <Card title={`Cielené upozornenia po okresoch${since ? ` od ${since}` : ""}`}>
              {data.targeted.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  V poslednom období neodišlo žiadne cielené upozornenie.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.targeted.map((t) => (
                    <li key={t.kind}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium">{KIND_LABEL[t.kind] ?? t.kind}</span>
                        <span className="font-semibold tabular-nums">{t.n}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{t.okresy.join(", ")}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Zvonček uchováva upozornenia 24 hodín a zoznam cielených upozornení len po dobu ich
            ochrannej lehoty, dlhšia história odoslaných upozornení sa neukladá. Počty sú súhrnné,
            bez údajov o jednotlivcoch.
          </p>
        </>
      )}
    </StatsPage>
  );
}
