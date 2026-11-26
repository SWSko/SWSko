import MapInfo from "@/components/MapInfo";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, useMap, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import type { FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Wind } from "lucide-react";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { listLiveGusts, type LiveGust } from "@/lib/wind-live.functions";
import { WIND_LEVELS, WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import WindImageExport from "@/components/WindImageExport";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n";
import { dirArrowHtml, dirLabel } from "@/lib/wind-dir";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

/** Farba čísla podľa sily nárazu. */
function labelColor(gustMs: number): string {
  const level = windLevel(gustMs);
  return level === "none"
    ? "var(--foreground)"
    : WIND_LEVEL_COLOR[level as "report" | "warning" | "danger"];
}

/**
 * Preriedi stanice tak, aby bolo pokryté celé územie (farthest-point sampling).
 * Silné nárazy sú vždy zobrazené, zvyšok sa dopĺňa podľa priblíženia.
 */
function thinGusts(list: LiveGust[], limit: number): LiveGust[] {
  if (list.length <= limit) return list;
  const dist2 = (a: LiveGust, b: LiveGust) => {
    const dx = (a.lon - b.lon) * 0.67;
    const dy = a.lat - b.lat;
    return dx * dx + dy * dy;
  };
  const must = list.filter((g) => windLevel(g.gust) !== "none");
  const rest = list
    .filter((g) => windLevel(g.gust) === "none")
    .sort((a, b) => a.lon - b.lon);
  const picked: LiveGust[] = must.length ? [...must] : [rest.shift()!];
  while (picked.length < limit && rest.length) {
    let bestIdx = 0;
    let bestDist = -1;
    rest.forEach((cand, i) => {
      let nearest = Infinity;
      for (const p of picked) nearest = Math.min(nearest, dist2(cand, p));
      if (nearest > bestDist) {
        bestDist = nearest;
        bestIdx = i;
      }
    });
    picked.push(rest.splice(bestIdx, 1)[0]!);
  }
  return picked;
}

/** Čas merania v miestnom čase, napr. „21:35“. */
function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
}

export default function WindMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const isMobile = useIsMobile();
  const fetchGusts = useServerFn(listRecentGusts);
  const fetchLive = useServerFn(listLiveGusts);

  useEffect(() => {
    let alive = true;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const { data } = useQuery({
    queryKey: ["wind-gusts"],
    queryFn: () => fetchGusts(),
    refetchInterval: 5 * 60_000,
    staleTime: 4 * 60_000,
    refetchOnWindowFocus: false,
  });

  const { data: liveData } = useQuery({
    queryKey: ["wind-gusts-live"],
    queryFn: () => fetchLive(),
    refetchInterval: 2 * 60_000,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const gusts: WindGust[] = useMemo(() => data ?? [], [data]);
  const live: LiveGust[] = useMemo(() => liveData ?? [], [liveData]);
  const [heat, setHeat] = useHeatMode("wind");
  const heatPoints = useMemo<HeatPoint[]>(
    () => live.map((g) => ({ lat: g.lat, lon: g.lon, v: toKmh(g.gust) })),
    [live],
  );
  const top = useMemo(() => [...live].sort((a, b) => b.gust - a.gust).slice(0, 10), [live]);
  const strongest = top[0];

  const shown = useMemo(() => {
    const z = Math.floor(zoom);
    const limit = z <= 7 ? 25 : z === 8 ? 45 : z === 9 ? 80 : z === 10 ? 140 : Infinity;
    if (!Number.isFinite(limit)) return live;
    return thinGusts(live, isMobile ? Math.round((limit as number) * 0.6) : (limit as number));
  }, [live, zoom, isMobile]);

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
            <Wind className="h-3.5 w-3.5 text-primary" />
            {strongest
              ? t("map.wind.strongestGust", { speed: toKmh(strongest.gust), name: strongest.name, time: formatTime(strongest.measuredAt) })
              : t("map.wind.noneNotable")}
          </span>
        </div>
        <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[4/3] sm:aspect-[2/1]">
        {geo ? (
          <>
          <MapContainer
          zoomSnap={0.25}
            center={[48.7, 19.5]}
            zoom={7}
            zoomControl
            attributionControl={false}
            dragging
            scrollWheelZoom
            doubleClickZoom
            touchZoom
            maxZoom={12}
            style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          >
            <FitToBounds data={geo} />
            <ZoomListener onZoom={setZoom} />
            {heat && geo ? <HeatLayer points={heatPoints} clip={geo} stops={HEAT_SCALES.wind} /> : null}
            <GeoJSON
              key={heat ? "heat" : "plain"}
              data={geo}
              style={() => ({ ...DISTRICT_BASE_STYLE, ...(heat ? { fillOpacity: 0 } : {}) })}
            />
            {shown.map((g) => {
              const color = labelColor(g.gust);
              const strong = windLevel(g.gust) !== "none";
              return (
                <Marker
                  key={g.stationId}
                  position={[g.lat, g.lon]}
                  icon={L.divIcon({
                    className: "sws-temp-label",
                    html: `<span style="color:${color};font-weight:${strong ? 800 : 600};white-space:nowrap">${toKmh(g.gust)}${dirArrowHtml(g.windDir, color, isMobile ? 14 : 12)}</span>`,
                    iconSize: [isMobile ? 56 : 48, 22],
                    iconAnchor: [isMobile ? 28 : 24, 11],
                  })}
                >
                  <MapInfo>
                    <div className="text-center">
                      <strong className="block text-sm">{g.name}</strong>
                      <span className="text-lg font-extrabold" style={{ color }}>
                        {toKmh(g.gust)} km/h
                      </span>
                      <span className="mt-0.5 block text-xs">
                        {g.windDir != null ? `${dirLabel(g.windDir)} (${Math.round(g.windDir)}°) · ` : ""}
                        {formatTime(g.measuredAt)}
                      </span>
                    </div>
                  </MapInfo>
                </Marker>
              );
            })}
            <MapFullscreen />
          </MapContainer>
          <HeatToggle on={heat} onChange={setHeat} />
          <div className="pointer-events-none absolute bottom-2 right-2 z-[500] flex gap-2 rounded-lg border border-border/70 bg-background/85 px-2 py-1 text-[10px] sm:bottom-3 sm:right-3 sm:flex-col sm:gap-1 sm:px-2.5 sm:py-1.5 sm:text-[11px] text-foreground shadow-lg backdrop-blur">
            {(["report", "warning", "danger"] as const).map((lvl) => (
              <span key={lvl} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: WIND_LEVEL_COLOR[lvl] }} />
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

      <div className="flex justify-center">
        <WindImageExport gusts={gusts} all={live} />
      </div>


      <div className="rounded-xl border border-border bg-card/40 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Wind className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("map.wind.strongestLast10")}
          </h2>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("map.wind.noneMeasured")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {top.map((g) => (
              <li
                key={g.stationId}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate">
                  {g.name}
                  <span className="text-muted-foreground">
                    {" "}· {g.windDir != null ? `${dirLabel(g.windDir)} · ` : ""}
                    {formatTime(g.measuredAt)}
                  </span>
                </span>
                <span
                  className="shrink-0 font-mono font-semibold"
                  style={{
                    color:
                      WIND_LEVEL_COLOR[
                        windLevel(g.gust) === "none"
                          ? "report"
                          : (windLevel(g.gust) as "report" | "warning" | "danger")
                      ],
                  }}
                >
                  {toKmh(g.gust)} km/h
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
