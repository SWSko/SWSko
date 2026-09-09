import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import { useIsMobile } from "@/hooks/use-mobile";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import type { CountryCode } from "@/lib/countries";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.1));
  }, [data, map]);
  return null;
}

type Row = {
  id: string;
  name: string;
  lat?: number;
  lon?: number;
  gust?: number | null;
  wind?: number | null;
  obsTime: string;
};

/** Mapa nárazov vetra pre Česko alebo Rakúsko — hodnoty z meraní staníc. */
export default function CountryWindMap({ country }: { country: Exclude<CountryCode, "SK"> }) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const isMobile = useIsMobile();
  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);

  useEffect(() => {
    let cancel = false;
    fetch(country === "CZ" ? "/data/cz-districts.geojson" : "/data/at-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [country]);

  const { data } = useQuery({
    queryKey: ["wind-stations", country],
    queryFn: () => (country === "CZ" ? fetchCz() : fetchAt()),
    refetchInterval: 15 * 60_000,
    staleTime: 10 * 60_000,
  });

  const rows = useMemo(() => {
    const list = (data?.stations ?? []) as Row[];
    return list
      .filter((s) => s.lat != null && s.lon != null && (s.gust ?? 0) > 0)
      .sort((a, b) => (b.gust ?? 0) - (a.gust ?? 0));
  }, [data]);

  if (!geo) {
    return <div className="aspect-[3/2] w-full animate-pulse rounded-xl bg-card/50" />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card/40">
      <MapContainer
        style={{ aspectRatio: "3 / 2", width: "100%", background: "transparent" }}
        zoomControl
        scrollWheelZoom
        attributionControl={false}
      >
        <FitToBounds data={geo} />
        <GeoJSON data={geo} style={() => DISTRICT_BASE_STYLE} />
        {rows.map((s) => {
          const gust = s.gust ?? 0;
          const level = windLevel(gust);
          const color = level === "none" ? "#64748b" : WIND_LEVEL_COLOR[level];
          const r = (isMobile ? 3 : 5) + Math.min(isMobile ? 6 : 10, gust * 0.35);
          return (
            <CircleMarker
              key={s.id}
              center={[s.lat as number, s.lon as number]}
              radius={r}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.75, weight: 1 }}
            >
              <Tooltip direction="top" offset={[0, -4]}>
                <div className="text-xs">
                  <strong>{s.name}</strong>
                  <br />
                  náraz {Math.round(toKmh(gust))} km/h
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
      {rows.length === 0 ? (
        <p className="border-t border-border/60 p-3 text-center text-xs text-muted-foreground">
          Momentálne nemáme žiadne merania nárazov vetra.
        </p>
      ) : null}
    </div>
  );
}
