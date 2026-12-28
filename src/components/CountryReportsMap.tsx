import { logError } from "@/lib/log-error";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { listReports, type Report } from "@/lib/reports.functions";
import { featureContains } from "@/lib/geo-utils";
import QuickReport from "@/components/QuickReport";
import ReportsMap from "@/components/ReportsMap";
import { useT, type TranslationKey } from "@/i18n";
import ReportsLoadNotice from "@/components/ReportsLoadNotice";

type Conf = {
  geoUrl: string;
  center: [number, number];
  activeKey: TranslationKey;
  outsideKey: TranslationKey;
};

type Country = "CZ" | "AT" | "PL" | "HU";

const CONF: Record<Country, Conf> = {
  CZ: {
    geoUrl: "/data/cz-districts.geojson",
    center: [49.8, 15.5],
    activeKey: "map.reports.activeCz",
    outsideKey: "map.reports.outsideCz",
  },
  AT: {
    geoUrl: "/data/at-districts.geojson",
    center: [47.6, 13.35],
    activeKey: "map.reports.activeAt",
    outsideKey: "map.reports.outsideAt",
  },
  PL: {
    geoUrl: "/data/pl-districts.geojson",
    center: [52.1, 19.4],
    activeKey: "map.reports.activePl",
    outsideKey: "map.reports.outsidePl",
  },
  HU: {
    geoUrl: "/data/hu-districts.geojson",
    center: [47.1, 19.4],
    activeKey: "map.reports.activeHu",
    outsideKey: "map.reports.outsideHu",
  },
};

/** Mapa hlásení pre susednú krajinu — rovnaká grafika ako slovenská mapa. */
export default function CountryReportsMap({ country }: { country: Country }) {
  const t = useT();
  const conf = CONF[country];
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    let cancel = false;
    setGeo(null);
    fetch(conf.geoUrl)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("CountryReportsMap"));
    return () => {
      cancel = true;
    };
  }, [conf.geoUrl]);

  const {
    data: allReports = [],
    refetch,
    isPending,
    isError,
    isFetching,
  } = useQuery({
    // Malé písmená: rovnaký kľúč používa zoznam hlásení aj obnova po odoslaní formulára.
    queryKey: ["reports", country.toLowerCase()],
    queryFn: () => listReports({ data: { country } }),
    refetchInterval: 60_000,
  });

  const resolveOkres = useCallback(
    (lat: number, lon: number): string | null => {
      if (!geo) return null;
      const f = geo.features.find((ft) => featureContains(ft, lon, lat));
      return (f?.properties as { name?: string } | undefined)?.name ?? null;
    },
    [geo],
  );

  const reports = useMemo(
    () =>
      (allReports as Report[]).filter(
        (r) => r.lat == null || r.lon == null || resolveOkres(r.lat, r.lon) !== null,
      ),
    [allReports, resolveOkres],
  );

  const useGps = () => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setPoint({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <>
      {isPending || isError ? (
        <ReportsLoadNotice error={isError} retry={refetch} fetching={isFetching} />
      ) : (
        <div className="mb-2 text-xs text-muted-foreground">
          {t(conf.activeKey)} <strong>{reports.length}</strong>
        </div>
      )}

      <ReportsMap
        reports={reports}
        geoUrl={conf.geoUrl}
        center={conf.center}
        picking={picking}
        point={point}
        onPoint={(p) => {
          setPoint(p);
          setPicking(false);
        }}
      >
        <QuickReport
          country={country}
          point={point}
          picking={picking}
          onPick={setPicking}
          onUseGps={useGps}
          onDone={() => {
            setPoint(null);
            setPicking(false);
            void refetch();
          }}
          resolveOkres={resolveOkres}
          outsideMessage={t(conf.outsideKey)}
        />
      </ReportsMap>
    </>
  );
}
