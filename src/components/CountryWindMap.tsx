import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { Wind } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { WIND_LEVELS, WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import { useIsMobile } from "@/hooks/use-mobile";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

/** Rovnaký výpočet veľkosti bodu ako na slovenskej mape vetra. */
function radiusFor(gustMs: number, isMobile: boolean): number {
  const base = isMobile ? 3 : 6;
  const max = isMobile ? 7 : 13;
  return base + Math.min(max, (gustMs - WIND_LEVELS.report + 2) * 0.55);
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
}

type Row = {
  id: string;
  name: string;
  lat?: number;
  lon?: number;
  gust?: number | null;
  obsTime: string;
};

/**
 * Mapa nárazov vetra pre Česko/Rakúsko — rovnaké prahy, farby aj vzhľad
 * ako slovenská mapa vetra (zobrazujú sa len nárazy nad prahom hlásenia).
 */
export default function CountryWindMap({ country }: { country: Exclude<CountryCode, "SK"> }) {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const isMobile = useIsMobile();
  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);
  const fetchPl = useServerFn(getPlStations);
  const fetchHu = useServerFn(getHuStations);

  useEffect(() => {
    let alive = true;
    fetch(`/data/${country.toLowerCase()}-districts.geojson`)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [country]);

  const { data } = useQuery({
    queryKey: ["wind-stations", country],
    queryFn: () =>
      country === "CZ"
        ? fetchCz()
        : country === "AT"
          ? fetchAt()
          : country === "PL"
            ? fetchPl()
            : fetchHu(),
    refetchInterval: 15 * 60_000,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  const gusts = useMemo(() => {
    const list = (data?.stations ?? []) as Row[];
    return list
      .filter(
        (s) =>
          s.lat != null &&
          s.lon != null &&
          s.gust != null &&
          windLevel(s.gust as number) !== "none",
      )
      .sort((a, b) => (b.gust ?? 0) - (a.gust ?? 0));
  }, [data]);

  const strongest = gusts[0];
  const top = gusts.slice(0, 10);

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
            <Wind className="h-3.5 w-3.5 text-primary" />
            {strongest
              ? t("map.wind.strongestGust", { speed: toKmh(strongest.gust as number), name: strongest.name, time: formatTime(strongest.obsTime) })
              : t("map.wind.noneNotable")}
          </span>
        </div>
        <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-border bg-map-surface">
          {geo ? (
            <MapContainer
              zoomControl={false}
              attributionControl={false}
              dragging={false}
              scrollWheelZoom={false}
              doubleClickZoom={false}
              touchZoom={false}
              boxZoom={false}
              keyboard={false}
              zoomSnap={0.1}
              style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
            >
              <FitToBounds data={geo} />
              <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
              {gusts.map((s) => {
                const gust = s.gust as number;
                const level = windLevel(gust);
                if (level === "none") return null;
                const color = WIND_LEVEL_COLOR[level];
                return (
                  <CircleMarker
                    key={s.id}
                    center={[s.lat as number, s.lon as number]}
                    radius={radiusFor(gust, !!isMobile)}
                    pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.35 }}
                  >
                    <Tooltip direction="top">
                      <span className="text-xs font-medium">
                        {s.name}: {toKmh(gust)} km/h · {formatTime(s.obsTime)}
                      </span>
                    </Tooltip>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          ) : (
            <div className="h-full w-full animate-pulse bg-muted/20" />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {(["report", "warning", "danger"] as const).map((lvl) => (
          <span key={lvl} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: WIND_LEVEL_COLOR[lvl] }}
            />
            {t("map.wind.above", { speed: toKmh(WIND_LEVELS[lvl]) })}
          </span>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Wind className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("map.wind.strongest")}
          </h2>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("map.wind.noneMeasured")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {top.map((s) => {
              const gust = s.gust as number;
              const lvl = windLevel(gust);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    {s.name}
                    <span className="text-muted-foreground"> · {formatTime(s.obsTime)}</span>
                  </span>
                  <span
                    className="shrink-0 font-mono font-semibold"
                    style={{
                      color:
                        WIND_LEVEL_COLOR[
                          lvl === "none" ? "report" : (lvl as "report" | "warning" | "danger")
                        ],
                    }}
                  >
                    {toKmh(gust)} km/h
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
