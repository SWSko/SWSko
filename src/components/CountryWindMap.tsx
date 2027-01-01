import { logError } from "@/lib/log-error";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode, useMapValues } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapContainer, GeoJSON, Marker, useMap, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { Wind } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { WIND_LEVELS, WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import { dirArrowHtml, dirLabel } from "@/lib/wind-dir";
import { useIsMobile } from "@/hooks/use-mobile";
import { getCzStations } from "@/lib/cz-stations.functions";
import ModelEstimateNotice from "@/components/ModelEstimateNotice";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";
import { refitOnRotate } from "@/lib/map-rotate";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => map.fitBounds(bounds, { padding: [8, 8], animate: false });
    fit();
    map.setMaxBounds(bounds.pad(0.08));
    return refitOnRotate(map, fit);
  }, [data, map]);
  return null;
}

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
}

function labelColor(gustMs: number): string {
  const level = windLevel(gustMs);
  return level === "none" ? "var(--foreground)" : WIND_LEVEL_COLOR[level];
}

type Point = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  gust: number;
  windDir: number | null;
  obsTime: string;
};

/** Pokrytie celého územia: silné nárazy vždy, zvyšok podľa vzdialenosti. */
function thin(list: Point[], limit: number): Point[] {
  if (list.length <= limit) return list;
  const d2 = (a: Point, b: Point) => {
    const dx = (a.lon - b.lon) * 0.67;
    const dy = a.lat - b.lat;
    return dx * dx + dy * dy;
  };
  const must = list.filter((g) => windLevel(g.gust) !== "none");
  const rest = list.filter((g) => windLevel(g.gust) === "none").sort((a, b) => a.lon - b.lon);
  const picked: Point[] = must.length ? [...must] : [rest.shift()!];
  while (picked.length < limit && rest.length) {
    let bi = 0;
    let bd = -1;
    rest.forEach((c, i) => {
      let n = Infinity;
      for (const p of picked) n = Math.min(n, d2(c, p));
      if (n > bd) {
        bd = n;
        bi = i;
      }
    });
    picked.push(rest.splice(bi, 1)[0]!);
  }
  return picked;
}

/**
 * Mapa nárazov vetra pre CZ/AT/PL/HU — rovnaký vzhľad ako slovenská mapa:
 * číslo nárazu pri každej stanici, zvýraznenie silných nárazov a šípka smeru.
 */
export default function CountryWindMap({
  country,
  exportButton,
}: {
  country: Exclude<CountryCode, "SK">;
  /** stiahnutie obrázka pod mapou */
  exportButton?: ReactNode;
}) {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(6);
  const [heat, setHeat] = useHeatMode("wind");
  const [showValues] = useMapValues();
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
      .catch(logError("CountryWindMap"));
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
    refetchInterval: 10 * 60_000,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  const points = useMemo<Point[]>(() => {
    const list = (data?.stations ?? []) as Array<{
      id: string;
      name: string;
      lat?: number;
      lon?: number;
      gust?: number | null;
      windDir?: number | null;
      obsTime: string;
    }>;
    return list
      .filter(
        (s) =>
          s.lat != null && s.lon != null && typeof s.gust === "number" && Number.isFinite(s.gust),
      )
      .map((s) => ({
        id: s.id,
        name: s.name,
        lat: s.lat as number,
        lon: s.lon as number,
        gust: s.gust as number,
        windDir: s.windDir ?? null,
        obsTime: s.obsTime,
      }))
      .sort((a, b) => b.gust - a.gust);
  }, [data]);
  const heatPoints = useMemo<HeatPoint[]>(
    () => points.map((g) => ({ lat: g.lat, lon: g.lon, v: toKmh(g.gust) })),
    [points],
  );

  const top = points.slice(0, 10);
  const strongest = top[0];

  const shown = useMemo(() => {
    const base = country === "PL" ? 1 : 0; // Poľsko je väčšie, mapa je viac oddialená
    const z = Math.floor(zoom) + base;
    const limit = z <= 6 ? 25 : z === 7 ? 40 : z === 8 ? 70 : z === 9 ? 120 : Infinity;
    if (!Number.isFinite(limit)) return points;
    return thin(points, isMobile ? Math.round(limit * 0.6) : limit);
  }, [points, zoom, country, isMobile]);

  return (
    <div className="space-y-4">
      {data && "estimated" in data && data.estimated ? <ModelEstimateNotice source="ČHMÚ" /> : null}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
            <Wind className="h-3.5 w-3.5 text-primary" />
            {strongest
              ? t("map.wind.strongestGust", {
                  speed: toKmh(strongest.gust),
                  name: strongest.name,
                  time: formatTime(strongest.obsTime),
                })
              : t("map.wind.noneNotable")}
          </span>
          <HeatToggle on={heat} onChange={setHeat} withValues className="!mb-0 sm:ml-auto" />
        </div>
        <div className="relative w-full overflow-hidden rounded-xl aspect-[4/3] sm:aspect-[2/1]">
          {geo ? (
            <>
              <MapContainer
                center={[49, 17]}
                zoom={6}
                zoomControl
                attributionControl={false}
                dragging
                scrollWheelZoom
                doubleClickZoom
                touchZoom
                maxZoom={12}
                zoomSnap={0.1}
                style={{ height: "100%", width: "100%", background: "transparent" }}
              >
                <NeighborBackdrop home={country} />
                <FitToBounds data={geo} />
                <ZoomListener onZoom={setZoom} />
                {heat && geo ? (
                  <HeatLayer points={heatPoints} clip={geo} stops={HEAT_SCALES.wind} />
                ) : null}
                <GeoJSON
                  key={heat ? "heat" : "plain"}
                  data={geo}
                  style={() => ({ ...DISTRICT_BASE_STYLE, ...(heat ? { fillOpacity: 0 } : {}) })}
                />
                {(!heat || showValues) &&
                  shown.map((s) => {
                    const color = labelColor(s.gust);
                    const strong = windLevel(s.gust) !== "none";
                    return (
                      <Marker
                        key={s.id}
                        position={[s.lat, s.lon]}
                        icon={L.divIcon({
                          className: "sws-temp-label sws-wind-label",
                          html: `<span style="color:${color};font-weight:${strong ? 800 : 600};white-space:nowrap">${toKmh(s.gust)}${dirArrowHtml(s.windDir, color, isMobile ? 10 : 12)}</span>`,
                          iconSize: [isMobile ? 40 : 48, isMobile ? 18 : 22],
                          iconAnchor: [isMobile ? 20 : 24, isMobile ? 9 : 11],
                        })}
                      >
                        <MapInfo>
                          <div className="text-center">
                            <strong className="block text-sm">{s.name}</strong>
                            <span className="text-lg font-extrabold" style={{ color }}>
                              {toKmh(s.gust)} km/h
                            </span>
                            <span className="mt-0.5 block text-xs">
                              {s.windDir != null
                                ? `${dirLabel(s.windDir)} (${Math.round(s.windDir)}°) · `
                                : ""}
                              {formatTime(s.obsTime)}
                            </span>
                          </div>
                        </MapInfo>
                      </Marker>
                    );
                  })}
                <MapFullscreen />
              </MapContainer>
              <div className="pointer-events-none absolute bottom-2 right-2 z-[500] flex gap-2 rounded-lg border border-border/70 bg-background/85 px-2 py-1 text-[10px] sm:bottom-3 sm:right-3 sm:flex-col sm:gap-1 sm:px-2.5 sm:py-1.5 sm:text-[11px] text-foreground shadow-lg backdrop-blur">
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
            </>
          ) : (
            <div className="h-full w-full animate-pulse bg-muted/20" />
          )}
        </div>
      </div>

      {exportButton ? <div className="flex justify-center">{exportButton}</div> : null}

      <div className="rounded-xl border border-border bg-card/40 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Wind className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("map.wind.strongest")}
          </h2>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("map.wind.noneMeasured")}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {top.map((s) => {
              const lvl = windLevel(s.gust);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    {s.name}
                    <span className="text-muted-foreground">
                      {" "}
                      · {s.windDir != null ? `${dirLabel(s.windDir)} · ` : ""}
                      {formatTime(s.obsTime)}
                    </span>
                  </span>
                  <span
                    className="shrink-0 font-mono font-semibold"
                    style={{ color: WIND_LEVEL_COLOR[lvl === "none" ? "report" : lvl] }}
                  >
                    {toKmh(s.gust)} km/h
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
