import { useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { listReports, type Report } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import { DISTRICT_BASE_STYLE, featureContains } from "@/lib/geo-utils";
import QuickReport from "@/components/mapa/QuickReport";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.1));
  }, [data, map]);
  return null;
}

function ClickPicker({
  active,
  onPoint,
}: {
  active: boolean;
  onPoint: (p: { lat: number; lon: number }) => void;
}) {
  useMapEvents({
    click: (e) => {
      if (active) onPoint({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

/** Mapa hlásení pre Rakúsko — okresy ČR, aktívne hlásenia a rýchle nahlásenie. */
export default function AtReportsMap() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/data/at-districts.geojson")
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
    queryKey: ["reports", "at"],
    queryFn: () => listReports({ data: { country: "AT" } }),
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
        (r) => r.lat != null && r.lon != null && resolveOkres(r.lat, r.lon) !== null,
      ),
    [allReports, resolveOkres],
  );

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of reports) {
      const name = r.lat != null && r.lon != null ? resolveOkres(r.lat, r.lon) : null;
      if (name) m.set(name, (m.get(name) ?? 0) + 1);
    }
    return m;
  }, [reports, resolveOkres]);

  const styleFor = useCallback(
    (feature?: Feature) => {
      const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
      const n = counts.get(name) ?? 0;
      return n > 0
        ? { ...DISTRICT_BASE_STYLE, fillColor: "#f97316", fillOpacity: 0.25 }
        : { ...DISTRICT_BASE_STYLE };
    },
    [counts],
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
        Aktívne hlásenia z Rakúska za posledných 45 minút: <strong>{reports.length}</strong>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[3/2]">
        <MapContainer
          center={[47.6, 13.35]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl={false}
          attributionControl={false}
          scrollWheelZoom
          zoomSnap={0.25}
        >
          {geo ? (
            <>
              <FitToBounds data={geo} />
              <GeoJSON key={counts.size} data={geo} style={styleFor as never} />
            </>
          ) : null}

          <ClickPicker active={picking} onPoint={setPoint} />

          {reports.map((r) => {
            const s = styleForJav(r.typ_javu);
            return (
              <CircleMarker
                key={r.id}
                center={[r.lat as number, r.lon as number]}
                radius={7}
                pathOptions={{ color: s.color, fillColor: s.color, fillOpacity: 0.8, weight: 1 }}
              >
                <Tooltip>
                  <span className="text-xs font-medium">
                    {s.emoji} {r.typ_javu} — {r.lokalita}
                  </span>
                </Tooltip>
              </CircleMarker>
            );
          })}

          {point ? (
            <CircleMarker
              center={[point.lat, point.lon]}
              radius={8}
              pathOptions={{ color: "#38bdf8", fillColor: "#38bdf8", fillOpacity: 0.5 }}
            />
          ) : null}
        </MapContainer>

        <QuickReport
          country="AT"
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
          outsideMessage="Poloha je mimo Rakúska."
        />
      </div>

      {reports.length > 0 ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {reports.map((r) => {
            const s = styleForJav(r.typ_javu);
            return (
              <li
                key={r.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-card/60 px-3 py-2 text-sm"
              >
                <span
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs"
                  style={{ background: s.color }}
                >
                  {s.emoji}
                </span>
                <span className="min-w-0 truncate">
                  <strong>{r.typ_javu}</strong> — {r.lokalita}
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleTimeString("sk-SK", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Z Rakúska momentálne nemáme žiadne aktívne hlásenie. Nahlásiť počasie môžete priamo z mapy.
        </p>
      )}
    </>
  );
}
