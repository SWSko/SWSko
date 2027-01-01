import { MapActionBar } from "@/components/MapActions";
import { logError } from "@/lib/log-error";
import { useIsMobile } from "@/hooks/use-mobile";
import MapInfo from "@/components/MapInfo";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useHeatMode } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, Marker, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { useServerFn } from "@tanstack/react-start";
import { CloudRain, Loader2, RefreshCw } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import {
  getStationPrecipSums,
  getPrecipHistoryBounds,
  preparePrecipArchiveHour,
  type StationPrecipSum,
} from "@/lib/station-precip.functions";
import { archiveHours } from "@/lib/shmu-rain-archive";
import StationPrecipImageExport, {
  type DroppedStation,
} from "@/components/StationPrecipImageExport";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useT } from "@/i18n";
import PrecipMapBounds from "@/components/PrecipMapBounds";
import { mapAspectClass } from "@/lib/map-area";

type MapStation = StationPrecipSum;

/**
 * Preriedi stanice tak, aby bolo rovnomerne pokryté celé územie
 * (farthest-point sampling) — pri oddialení ukážeme len hlavné stanice.
 */
function thinStations(list: MapStation[], limit: number): MapStation[] {
  if (list.length <= limit) return list;
  const dist2 = (a: MapStation, b: MapStation) => {
    const dx = (a.lon - b.lon) * 0.67;
    const dy = a.lat - b.lat;
    return dx * dx + dy * dy;
  };
  const rest = [...list].sort((a, b) => a.lon - b.lon);
  const picked: MapStation[] = [rest.shift()!];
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

function ZoomListener({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvent("zoomend", (e) => onZoom(Math.floor(e.target.getZoom())));
  return null;
}

/** Farba bodu podľa úhrnu zrážok [mm]. */
function mmColor(mm: number): string {
  if (mm <= 0) return "#64748b";
  if (mm <= 1) return "#7dd3fc";
  if (mm <= 5) return "#38bdf8";
  if (mm <= 15) return "#facc15";
  if (mm <= 30) return "#fb923c";
  return "#ef4444";
}

function fmtMm(mm: number): string {
  if (mm > 0 && mm < 0.1) return "<0,1";
  return mm >= 10 ? String(Math.round(mm)) : mm.toFixed(1).replace(".", ",");
}

/** Mapa nameraných zrážok zo staníc SHMÚ (úhrn v mm za 1–48 h). */
export default function StationPrecipMap() {
  const t = useT();
  const fetchSums = useServerFn(getStationPrecipSums);
  const fetchBounds = useServerFn(getPrecipHistoryBounds);
  const prepareHour = useServerFn(preparePrecipArchiveHour);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [hours, setHours] = useState(24);
  const [zoom, setZoom] = useState(7);
  const [heat, setHeat] = useHeatMode("precip");
  const isMobile = useIsMobile();
  const [stations, setStations] = useState<MapStation[]>([]);
  const heatPoints = useMemo<HeatPoint[]>(
    () =>
      stations
        .filter((s) => s.lat != null && s.lon != null)
        .map((s) => ({ lat: s.lat as number, lon: s.lon as number, v: s.mm })),
    [stations],
  );
  const top = useMemo(
    () =>
      stations
        .filter((s) => s.mm >= 0.1)
        .sort((a, b) => b.mm - a.mm)
        .slice(0, 10),
    [stations],
  );
  const [label, setLabel] = useState<string | null>(null);
  const [dropped, setDropped] = useState<DroppedStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("StationPrecipMap"));
    return () => {
      cancel = true;
    };
  }, []);

  const load = useCallback(() => {
    const id = ++requestId.current;
    setLoading(true);
    const selectedHours = hours;
    const prepare = async () => {
      if (selectedHours !== 1 && selectedHours !== 6 && selectedHours !== 24) {
        const available = await fetchBounds();
        const range = {
          from: new Date(Date.parse(available.newest) - selectedHours * 3_600_000).toISOString(),
          to: available.newest,
        };
        for (const hour of archiveHours(range)) {
          if (id !== requestId.current) return null;
          await prepareHour({ data: { hour } });
        }
      }
      if (id !== requestId.current) return null;
      return fetchSums({ data: { hours: selectedHours } });
    };
    void prepare()
      .then((res) => {
        if (!res || id !== requestId.current) return;
        setFailed(false);
        setStations(res.stations);
        setLabel(res.label);
        setDropped(res.dropped ?? []);
      })
      .catch(() => {
        if (id === requestId.current) setFailed(true);
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hours]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [load]);

  const periodText =
    hours === 1 || hours === 6 || hours === 24
      ? t(`map.stprecip.hours.${hours}` as "map.stprecip.hours.24")
      : `${hours} h`;

  const wettest = useMemo(
    () => stations.reduce((best, s) => (s.mm > (best?.mm ?? 0) ? s : best), stations[0]),
    [stations],
  );

  // pri oddialení len hlavné stanice rovnomerne po celom území,
  // každé priblíženie odkryje ďalšie
  const visible = useMemo(() => {
    const limit =
      zoom <= 7 ? 45 : zoom === 8 ? 90 : zoom === 9 ? 170 : zoom === 10 ? 300 : Infinity;
    if (!Number.isFinite(limit)) return stations;
    const cap = isMobile ? Math.round((limit as number) * 0.6) : (limit as number);
    // pár najvýdatnejších staníc vždy, zvyšok rovnomerne po celej mape
    const top = [...stations]
      .filter((s) => s.mm > 0)
      .sort((a, b) => b.mm - a.mm)
      .slice(0, 5);
    const topIds = new Set(top.map((s) => s.id));
    const rest = stations.filter((s) => !topIds.has(s.id));
    return [...top, ...thinStations(rest, Math.max(0, cap - top.length))];
  }, [stations, zoom, isMobile]);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        {([1, 6, 24] as const).map((h) => (
          <Button
            key={h}
            type="button"
            size="sm"
            variant={hours === h ? "default" : "outline"}
            onClick={() => setHours(h)}
            className="h-8 px-3"
          >
            {t(`map.stprecip.period.${h}` as "map.stprecip.period.24")}
          </Button>
        ))}
        <div className="flex min-w-[220px] flex-1 items-center gap-3 rounded-lg border border-border/70 bg-card/60 px-3 py-2 sm:max-w-sm">
          <span className="shrink-0 font-medium text-foreground">Vlastné obdobie</span>
          <Slider
            aria-label="Počet hodín úhrnu zrážok"
            min={1}
            max={48}
            step={1}
            value={[hours]}
            onValueChange={(value) => setHours(value[0] ?? 24)}
          />
          <output className="w-10 shrink-0 text-right font-bold tabular-nums text-sky-300">
            {hours} h
          </output>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed
            ? t("map.precip.unavailable")
            : wettest && wettest.mm > 0
              ? t("map.stprecip.most", { name: wettest.name, mm: fmtMm(wettest.mm) })
              : t("map.stprecip.none")}
        </span>
        {label ? (
          <span className="text-muted-foreground">
            {label} · {stations.length} staníc
            {dropped.length ? ` · vynechané pre výpadok meraní: ${dropped.length}` : ""}
          </span>
        ) : null}
      </div>

      <HeatToggle on={heat} onChange={setHeat} />
      <div className={`relative w-full overflow-hidden rounded-xl ${mapAspectClass("sk")}`}>
        <MapContainer
          zoomSnap={0.25}
          center={[48.7, 19.7]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          zoomControl
          attributionControl={false}
          dragging
          scrollWheelZoom
          doubleClickZoom
          touchZoom
          maxZoom={12}
        >
          <NeighborBackdrop />
          {geo ? (
            <>
              <PrecipMapBounds data={geo} />
              <GeoJSON
                key={heat ? "heat" : "plain"}
                data={geo}
                style={() => ({ ...DISTRICT_BASE_STYLE, ...(heat ? { fillOpacity: 0 } : {}) })}
              />
              {heat && geo ? (
                <HeatLayer
                  points={heatPoints}
                  clip={geo}
                  stops={HEAT_SCALES.precip}
                  minValue={0.1}
                />
              ) : null}
            </>
          ) : null}
          <ZoomListener onZoom={setZoom} />
          {visible.map((s) => (
            <Marker
              key={s.id}
              position={[s.lat, s.lon]}
              icon={L.divIcon({
                className: s.mm > 0 ? "sws-temp-label" : "sws-bare-icon",
                html:
                  s.mm > 0
                    ? `<span style="color:${mmColor(s.mm)};font-weight:800">${fmtMm(s.mm)}</span>`
                    : `<span style="display:inline-block;width:7px;height:7px;border-radius:9999px;background:${mmColor(0)};opacity:.55"></span>`,
                iconSize: s.mm > 0 ? [36, 18] : [7, 7],
                iconAnchor: s.mm > 0 ? [18, 9] : [3.5, 3.5],
              })}
            >
              <MapInfo>
                <div className="text-center">
                  <strong className="block text-sm">{s.name}</strong>
                  <span className="text-lg font-extrabold" style={{ color: mmColor(s.mm) }}>
                    {fmtMm(s.mm)} mm
                  </span>
                  <span className="block text-[11px] opacity-70">
                    {t("map.stprecip.sumFor", { period: periodText })}
                  </span>
                </div>
              </MapInfo>
            </Marker>
          ))}
          <MapFullscreen />
        </MapContainer>
      </div>

      <MapActionBar>
        <StationPrecipImageExport stations={stations} hours={hours} dropped={dropped} />
      </MapActionBar>

      {/* legenda */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {heat ? (
          <span className="flex min-w-[220px] flex-1 items-center gap-2 text-muted-foreground sm:max-w-md">
            <span className="shrink-0">0,1</span>
            <span
              className="h-2.5 flex-1 rounded-full"
              style={{
                background: `linear-gradient(to right, ${HEAT_SCALES.precip
                  .map(([v, c]) => `${c} ${v}%`)
                  .join(", ")})`,
              }}
            />
            <span className="shrink-0">100+ mm</span>
          </span>
        ) : null}
        {(heat
          ? []
          : [
              { label: t("map.stprecip.legend.dry"), color: mmColor(0) },
              { label: "≤ 1 mm", color: mmColor(0.5) },
              { label: "1–5 mm", color: mmColor(3) },
              { label: "5–15 mm", color: mmColor(10) },
              { label: "15–30 mm", color: mmColor(20) },
              { label: "> 30 mm", color: mmColor(40) },
            ]
        ).map((item) => (
          <span
            key={item.label}
            className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </span>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={load}
          className="ml-auto h-7 gap-1.5 rounded-full px-2 text-muted-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </Button>
      </div>

      {top.length ? (
        <div className="mt-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs">
          <div className="mb-1.5 font-medium text-foreground/90">{t("map.stprecip.top")}</div>
          <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {top.map((s, i) => (
              <li key={s.id} className="flex items-baseline gap-2">
                <span className="w-4 shrink-0 text-right tabular-nums text-muted-foreground">
                  {i + 1}.
                </span>
                <span className="truncate text-foreground">{s.name}</span>
                <span
                  className="ml-auto shrink-0 font-semibold tabular-nums"
                  style={{ color: mmColor(s.mm) }}
                >
                  {fmtMm(s.mm)} mm
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </>
  );
}
