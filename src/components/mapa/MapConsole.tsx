import { useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { DISTRICT_BASE_STYLE, featureContains } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import NowPanel from "@/components/mapa/NowPanel";
import QuickReport from "@/components/mapa/QuickReport";
import { LAYERS, type LayerKey } from "@/components/mapa/layer-keys";
import {
  FitToBounds,
  LightningLayer,
  PrecipLayer,
  RadarLayer,
  ReportsLayer,
  WindLayer,
  type ShmuFrameFile,
} from "@/components/mapa/layers";
import { useLightning } from "@/hooks/useLightning";
import { computeStormCells, isNearSlovakia } from "@/lib/storm-cells";
import { listReports, type Report } from "@/lib/reports.functions";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { fetchShmuPrecipGridClient } from "@/lib/precip-shmu";
import { analyzePrecip, type PrecipAnalysis } from "@/lib/precip-cells";
import type { PrecipGrid } from "@/lib/precip-field";
import { styleForJav } from "@/lib/jav-style";
import { useQuery } from "@tanstack/react-query";
import { useRadarMotion } from "@/hooks/useRadarMotion";
import { radarDrift } from "@/lib/radar-motion";
import { nowcastOffsets } from "@/lib/radar-nowcast";
import { useT } from "@/i18n";

/** Zachytáva klik do mapy pri výbere polohy pre rýchle hlásenie. */
function ClickPicker({ active, onPoint }: { active: boolean; onPoint: (p: L.LatLng) => void }) {
  const map = useMap();
  useEffect(() => {
    map.getContainer().style.cursor = active ? "crosshair" : "";
    return () => {
      map.getContainer().style.cursor = "";
    };
  }, [active, map]);
  useMapEvents({
    click(e) {
      if (active) onPoint(e.latlng);
    },
  });
  return null;
}

function ZoomWatch({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMap();
  useEffect(() => {
    onZoom(map.getZoom());
  }, [map, onZoom]);
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  return null;
}

/** Celoobrazovková mapová konzola — vrstvy, časová os s nowcastom a rýchle hlásenie. */
export default function MapConsole() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [active, setActive] = useState<LayerKey[]>(["radar"]);
  const has = (k: LayerKey) => active.includes(k);
  const toggleLayer = (k: LayerKey) =>
    setActive((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  const showLayer = (k: LayerKey) => setActive((prev) => (prev.includes(k) ? prev : [...prev, k]));

  const [frames, setFrames] = useState<ShmuFrameFile[]>([]);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(7);
  const {
    data: reports = [],
    isPending: reportsPending,
    isError: reportsError,
    isFetching: reportsFetching,
    refetch: loadReports,
  } = useQuery({
    queryKey: ["reports", "list"],
    queryFn: () => listReports(),
    refetchInterval: 60_000,
  });
  const [gusts, setGusts] = useState<WindGust[]>([]);
  const [grid, setGrid] = useState<PrecipGrid | null>(null);
  const [selected, setSelected] = useState<Report[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => setGeo(d))
      .catch(() => {});
  }, []);

  const index2 = useMemo<{ feature: Feature; name: string; bbox: number[] }[]>(() => {
    if (!geo) return [];
    return geo.features.map((feature) => {
      const b = L.geoJSON(feature).getBounds();
      return {
        feature,
        name: (feature.properties as { name?: string } | undefined)?.name ?? "",
        bbox: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
      };
    });
  }, [geo]);

  const resolveOkres = useCallback(
    (lat: number, lon: number): string | null => {
      for (const it of index2) {
        if (lat < it.bbox[0] || lat > it.bbox[2] || lon < it.bbox[1] || lon > it.bbox[3]) continue;
        if (featureContains(it.feature, lon, lat)) return it.name || null;
      }
      return null;
    },
    [index2],
  );

  const strikes = useLightning(true, true, resolveOkres, isNearSlovakia);

  useEffect(() => {
    listRecentGusts()
      .then(setGusts)
      .catch(() => {});
  }, []);

  // radarové snímky
  useEffect(() => {
    let cancel = false;
    const load = () => {
      setLoading(true);
      fetch("/api/public/radar/shmu/frames")
        .then((r) => r.json() as Promise<{ frames?: ShmuFrameFile[] }>)
        .then((d) => {
          if (cancel) return;
          const list = (d.frames ?? []).slice(-12);
          setFrames(list);
          setIndex(Math.max(0, list.length - 1));
        })
        .catch(() => {})
        .finally(() => !cancel && setLoading(false));
    };
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => {
      cancel = true;
      window.clearInterval(t);
    };
  }, []);

  // mriežka zrážok pre vrstvu „Zrážky“
  const wantPrecip = has("zrazky");
  useEffect(() => {
    if (!wantPrecip || !frames.length) return;
    let cancel = false;
    fetchShmuPrecipGridClient(frames[frames.length - 1].file)
      .then((g) => {
        if (!cancel) setGrid(g);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [wantPrecip, frames]);

  const analysis = useMemo<PrecipAnalysis | null>(() => {
    if (!grid || !index2.length) return null;
    return analyzePrecip(grid, resolveOkres);
  }, [grid, index2, resolveOkres]);

  // odhad +15 až +60 min posunom posledného snímku podľa pohybu zrážok
  const radarField = useRadarMotion(has("radar"));
  const offsets = useMemo(
    () => nowcastOffsets(radarField ? radarDrift(radarField) : null),
    [radarField],
  );
  const liveIndex = Math.max(0, frames.length - 1);
  const timelineFrames = useMemo(() => {
    const past = frames.map((f) => new Date(f.time).getTime());
    if (!past.length) return past;
    const last = past[past.length - 1];
    return [...past, ...offsets.map((o) => last + o.minutes * 60_000)];
  }, [frames, offsets]);

  const safeIndex = Math.min(index, Math.max(0, timelineFrames.length - 1));
  const offset = safeIndex > liveIndex ? (offsets[safeIndex - liveIndex - 1] ?? null) : null;
  const t = useT();

  const storms = useMemo(() => computeStormCells(strikes).length, [strikes]);

  const useGps = () => {
    if (!navigator.geolocation) {
      toast.error("Prehliadač nepodporuje zisťovanie polohy.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setPicking(false);
      },
      () => toast.error("Polohu sa nepodarilo zistiť."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  if (!geo) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[calc(100dvh-4rem)] w-full flex-col lg:h-[calc(100dvh-4rem)] lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* výber vrstiev — dá sa zapnúť ľubovoľná kombinácia; bez posúvania na mobile */}
        <div className="grid grid-cols-5 gap-1 border-b border-border bg-background/80 p-1.5 backdrop-blur sm:flex sm:items-center sm:gap-1.5 sm:px-2 sm:py-2">
          {LAYERS.map((l) => {
            const on = has(l.key);
            return (
              <button
                key={l.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleLayer(l.key)}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-[10px] font-medium leading-none transition sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3 sm:py-1.5 sm:text-xs ${
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:bg-accent/50"
                }`}
              >
                <l.icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="truncate">{l.label}</span>
              </button>
            );
          })}
          {active.length > 0 && (
            <button
              type="button"
              onClick={() => setActive([])}
              title="Zrušiť všetky vrstvy"
              className="col-span-5 mx-auto mt-0.5 rounded-full px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground sm:col-span-1 sm:ml-auto sm:mt-0 sm:text-xs"
            >
              Zrušiť
            </button>
          )}
        </div>

        <div className="relative min-h-[52dvh] flex-1">
          <MapContainer
            center={[48.7, 19.5]}
            zoom={7}
            zoomControl={false}
            zoomSnap={0.1}
            zoomDelta={0.5}
            attributionControl={false}
            style={{ position: "absolute", inset: 0, background: "transparent" }}
            className="reports-map"
          >
            <FitToBounds data={geo} />
            <ZoomWatch onZoom={setZoom} />
            <ClickPicker
              active={picking}
              onPoint={(p) => {
                setPoint({ lat: p.lat, lon: p.lng });
                setPicking(false);
              }}
            />
            <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />

            {has("radar") && (
              <RadarLayer frames={frames} index={Math.min(safeIndex, liveIndex)} offset={offset} />
            )}
            {has("zrazky") && <PrecipLayer grid={grid} analysis={analysis} />}
            {has("blesky") && <LightningLayer strikes={strikes} />}
            {has("vietor") && <WindLayer gusts={gusts} />}
            {has("hlasenia") && (
              <ReportsLayer reports={reports} zoom={zoom} onSelect={setSelected} />
            )}
          </MapContainer>

          <QuickReport
            point={point}
            picking={picking}
            onPick={setPicking}
            onUseGps={useGps}
            onDone={() => {
              setPoint(null);
              loadReports();
              showLayer("hlasenia");
            }}
            resolveOkres={resolveOkres}
          />
        </div>

        {/* časová os radaru */}
        {has("radar") && timelineFrames.length > 1 && (
          <div className="border-t border-border bg-background/80 px-3 py-2 backdrop-blur">
            <div className="mx-auto max-w-2xl">
              <MapTimeline
                frames={timelineFrames}
                index={safeIndex}
                onIndex={setIndex}
                loading={loading}
                holdLastMs={800}
                liveIndex={liveIndex}
              />
              <p className="mt-1 text-center text-[11px] text-muted-foreground">
                {offsets.length
                  ? `Radar SHMÚ · koniec osi do +60 min je ${t("map.timeline.forecastNote").charAt(0).toLowerCase()}${t("map.timeline.forecastNote").slice(1)}`
                  : "História radaru SHMÚ"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* bočný panel */}
      <aside className="w-full shrink-0 overflow-y-auto border-t border-border bg-background/60 p-3 lg:h-full lg:w-80 lg:border-l lg:border-t-0">
        <NowPanel
          storms={storms}
          strikes={strikes.length}
          reports={reports}
          onLayer={showLayer}
          reportsPending={reportsPending}
          reportsError={reportsError}
          reportsFetching={reportsFetching}
          retryReports={loadReports}
        />
      </aside>

      {/* detail vybraných hlásení */}
      {selected && (
        <div className="absolute inset-y-0 right-0 z-[700] w-full max-w-sm overflow-y-auto border-l border-border bg-background/95 p-4 shadow-2xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {selected.length === 1 ? "Hlásenie" : `${selected.length} hlásení`}
            </h2>
            <button
              type="button"
              aria-label="Zavrieť"
              onClick={() => setSelected(null)}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="space-y-3">
            {selected.map((r) => {
              const s = styleForJav(r.typ_javu);
              return (
                <li key={r.id} className="rounded-xl border border-border bg-card/70 p-3">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span>{s.emoji}</span>
                    <span>{r.typ_javu}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleTimeString("sk-SK", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.lokalita}
                    {r.okres ? ` · okres ${r.okres}` : ""}
                  </p>
                  {r.text_hlasenia ? <p className="mt-2 text-sm">{r.text_hlasenia}</p> : null}
                  {r.obrazok_url ? (
                    <img
                      src={r.obrazok_url}
                      alt={`Hlásenie: ${r.typ_javu}`}
                      loading="lazy"
                      className="mt-2 w-full rounded-lg"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
