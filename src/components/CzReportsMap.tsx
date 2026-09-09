import { useCallback, useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { listReports, type Report } from "@/lib/reports.functions";
import { featureContains } from "@/lib/geo-utils";
import QuickReport from "@/components/mapa/QuickReport";
import ReportsMap from "@/components/ReportsMap";
import { useT } from "@/i18n";

/** Mapa hlásení pre Česko — rovnaká grafika ako slovenská mapa hlásení. */
export default function CzReportsMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/data/cz-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  const { data: allReports = [], refetch } = useQuery({
    queryKey: ["reports", "cz"],
    queryFn: () => listReports({ data: { country: "CZ" } }),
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
      <div className="mb-2 text-xs text-muted-foreground">
        {t("map.reports.activeCz")} <strong>{reports.length}</strong>
      </div>

      <ReportsMap
        reports={reports}
        geoUrl="/data/cz-districts.geojson"
        center={[49.8, 15.5]}
        picking={picking}
        point={point}
        onPoint={(p) => {
          setPoint(p);
          setPicking(false);
        }}
      >
        <QuickReport
          country="CZ"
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
          outsideMessage={t("map.reports.outsideCz")}
        />
      </ReportsMap>
    </>
  );
}
