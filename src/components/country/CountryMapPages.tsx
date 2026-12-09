import { REPORT_FAB_CLASS } from "@/components/layout/ReportFab";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ClientOnly, useLocation } from "@tanstack/react-router";
import { CloudRain, Loader2, MapPin, Plus, Radar as RadarIcon, Wind, Zap } from "lucide-react";
import { useT } from "@/i18n";
import { lazyRetry } from "@/lib/lazy-retry";
import { COUNTRY_SLUG, type NeighborCountry } from "@/lib/country-pages";
import { usePageView } from "@/components/ViewCounter";
import { useIsStaff } from "@/hooks/useIsStaff";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import RadarScale from "@/components/RadarScale";
import ReportForm from "@/components/ReportForm";
import CountryReportsList from "@/components/CountryReportsList";
import ReportPhotoGallery from "@/components/ReportPhotoGallery";
import {
  initialReportsView,
  rememberReportsView,
  ReportsViewToggle,
  type ReportsView,
} from "@/components/ReportsViewToggle";
import CountryImageExport from "@/components/CountryImageExport";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const CountryLightningMap = lazyRetry(() => import("@/components/CountryLightningMap"));
const CountryReportsMap = lazyRetry(() => import("@/components/CountryReportsMap"));
const CountryRadarMap = lazyRetry(() => import("@/components/CountryRadarMap"));
const CountryWindMap = lazyRetry(() => import("@/components/CountryWindMap"));
const PrecipMap = lazyRetry(() => import("@/components/PrecipMap"));

type PageProps = { country: NeighborCountry };

function MapFallback({ aspect = "aspect-[3/2]" }: { aspect?: string }) {
  return (
    <div
      className={`flex ${aspect} w-full items-center justify-center rounded-xl border border-border bg-card/40`}
    >
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/** Spoločná kostra mapovej stránky krajiny: nadpis s ikonou, obsah a zdieľanie. */
function MapPageShell({
  country,
  icon,
  iconClass,
  title,
  intro,
  children,
}: {
  country: NeighborCountry;
  icon: ReactNode;
  iconClass: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country={country} />
      <header className="mb-6 flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}>
          {icon}
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="text-sm text-muted-foreground">{intro}</p>
        </div>
      </header>

      {children}

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={title + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}

export function CountryLightningPage({ country }: PageProps) {
  const t = useT();
  const cc = COUNTRY_SLUG[country];
  usePageView("page", `${cc}-blesky`);
  // Rakúsko nemá vlastné znenie poznámky, používa české.
  const noteCc = cc === "at" ? "cz" : cc;
  return (
    <MapPageShell
      country={country}
      icon={<Zap className="h-5 w-5" />}
      iconClass="bg-yellow-400/15 text-yellow-400"
      title={t(`map.page.${cc}.lightning.title`)}
      intro={t("map.page.lightning.intro")}
    >
      <Suspense fallback={<MapFallback />}>
        <CountryLightningMap country={country} />
      </Suspense>
      <p className="mt-4 text-xs text-muted-foreground">{t(`map.page.${noteCc}.lightning.note`)}</p>
    </MapPageShell>
  );
}

export function CountryReportsPage({ country }: PageProps) {
  const t = useT();
  const cc = COUNTRY_SLUG[country];
  usePageView("page", `${cc}-hlasenia`);
  const { isAdmin } = useIsStaff();
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState<ReportsView>("hlasenia");
  useEffect(() => setView(initialReportsView()), []);
  const changeView = (v: ReportsView) => {
    setView(v);
    rememberReportsView(v);
  };
  // Tlačidlo „+“ z inej stránky: /cz/hlasenia?nove=1 rovno otvorí formulár
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("nove") === "1") setFormOpen(true);
  }, []);
  return (
    <MapPageShell
      country={country}
      icon={<MapPin className="h-5 w-5" />}
      iconClass="bg-orange-500/15 text-orange-400"
      title={t(`map.page.${cc}.reports.title`)}
      intro={t(`map.page.${cc}.reports.intro`)}
    >
      {isAdmin ? (
        <div className="mb-4 flex justify-end">
          <CountryImageExport country={country} kind="hlasenia" />
        </div>
      ) : null}

      <ReportsViewToggle view={view} onChange={changeView} />

      {view === "fotky" ? (
        <ReportPhotoGallery country={country} />
      ) : (
        <>
          <Suspense fallback={<MapFallback />}>
            <CountryReportsMap country={country} />
          </Suspense>
          <CountryReportsList country={country} />
        </>
      )}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        aria-label={t("map.page.reports.addBtn")}
        className={REPORT_FAB_CLASS}
      >
        <Plus className="h-6 w-6 sm:h-7 sm:w-7" />
      </button>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("map.page.reports.addBtn")}</DialogTitle>
            <DialogDescription>{t("map.page.reports.formDesc")}</DialogDescription>
          </DialogHeader>
          <ReportForm country={country} onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </MapPageShell>
  );
}

/** Odkaz na poskytovateľa radarových dát v úvode stránky. */
const RADAR_SOURCE: Record<NeighborCountry, { href: string; label: string }> = {
  CZ: { href: "https://opendata.chmi.cz/", label: "ČHMÚ" },
  AT: { href: "https://data.hub.geosphere.at/", label: "GeoSphere Austria" },
  HU: {
    href: "https://www.eumetnet.eu/activities/observations-programme/current-activities/opera/",
    label: "EUMETNET OPERA",
  },
  PL: {
    href: "https://www.eumetnet.eu/activities/observations-programme/current-activities/opera/",
    label: "EUMETNET OPERA",
  },
};

/** Legenda intenzity zrážok pre krajiny, ktoré nepoužívajú stupnicu dBZ slovenského radaru. */
function PrecipIntensityLegend({ cc }: { cc: "at" | "hu" | "pl" }) {
  const t = useT();
  const rows: [string, string][] = [
    ["#2a94d6", t(`map.page.${cc}.radar.scale.light`)],
    ["#48c45a", t(`map.page.${cc}.radar.scale.moderate`)],
    ["#f2e23e", t(`map.page.${cc}.radar.scale.heavy`)],
    ["#f4b028", t(`map.page.${cc}.radar.scale.intense`)],
    ["#f26a20", t(`map.page.${cc}.radar.scale.shower`)],
    ["#d61e3c", t(`map.page.${cc}.radar.scale.storm`)],
    ["#a820c8", t(`map.page.${cc}.radar.scale.extreme`)],
  ];
  return (
    <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
      <p className="text-sm font-semibold">{t(`map.page.${cc}.radar.intensity`)}</p>
      <ul className="mt-2 grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
        {rows.map(([color, label]) => (
          <li key={label} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CountryRadarPage({ country }: PageProps) {
  const t = useT();
  const cc = COUNTRY_SLUG[country];
  usePageView("page", `${cc}-radar`);
  const source = RADAR_SOURCE[country];
  return (
    <MapPageShell
      country={country}
      icon={<RadarIcon className="h-5 w-5" />}
      iconClass="bg-gradient-primary text-primary-foreground shadow-glow"
      title={t(`map.page.${cc}.radar.title`)}
      intro={
        <>
          {t(`map.page.${cc}.radar.intro`)}{" "}
          <a
            href={source.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {source.label}
          </a>
        </>
      }
    >
      <ClientOnly fallback={<MapFallback />}>
        <Suspense fallback={<MapFallback />}>
          <CountryRadarMap country={country} />
        </Suspense>
      </ClientOnly>

      {cc === "cz" ? <RadarScale className="mt-4" /> : <PrecipIntensityLegend cc={cc} />}

      <p className="mt-4 text-xs text-muted-foreground">{t(`map.page.${cc}.radar.note`)}</p>
    </MapPageShell>
  );
}

export function CountryWindPage({ country }: PageProps) {
  const t = useT();
  const cc = COUNTRY_SLUG[country];
  usePageView("page", `${cc}-vietor`);
  return (
    <MapPageShell
      country={country}
      icon={<Wind className="h-5 w-5" />}
      iconClass="bg-primary/15 text-primary"
      title={t(`map.page.${cc}.wind.title`)}
      intro={t(`map.page.${cc}.wind.intro`)}
    >
      <div className="mb-4 flex justify-end">
        <CountryImageExport country={country} kind="vietor" />
      </div>

      <Suspense fallback={<MapFallback />}>
        <CountryWindMap country={country} />
      </Suspense>
    </MapPageShell>
  );
}

export function CountryPrecipPage({ country }: PageProps) {
  const t = useT();
  const cc = COUNTRY_SLUG[country];
  usePageView("page", `${cc}-zrazky`);
  return (
    <MapPageShell
      country={country}
      icon={<CloudRain className="h-5 w-5" />}
      iconClass="bg-sky-400/15 text-sky-400"
      title={t(`map.page.${cc}.precip.title`)}
      intro={t(`map.page.${cc}.precip.intro`)}
    >
      <Suspense fallback={<MapFallback aspect="aspect-[2/1]" />}>
        <PrecipMap country={country} />
      </Suspense>
    </MapPageShell>
  );
}
