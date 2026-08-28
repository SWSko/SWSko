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
import { useRadarMotion } from "@/hooks/useRadarMotion";
import { radarDrift } from "@/lib/radar-motion";
import { computeStormCells, isNearSlovakia } from "@/lib/storm-cells";
import { listReports, type Report } from "@/lib/reports.functions";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { fetchShmuPrecipGridClient } from "@/lib/precip-shmu";
import { analyzePrecip, type PrecipAnalysis } from "@/lib/precip-cells";
import type { PrecipGrid } from "@/lib/precip-field";
import { styleForJav } from "@/lib/jav-style";

const FORECAST_STEPS = [15, 30, 45, 60];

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
  const [reports, setReports] = useState<Report[]>([]);
  const [gusts, setGusts] = useState<WindGust[]>([]);
  const [grid, setGrid] = useState<PrecipGrid | null>(null);
  const [selected, setSelected] = useState<Report[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const radarField = useRadarMotion(true);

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

  const loadReports = useCallback(() => {
    listReports()
      .then(setReports)
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadReports();
    listRecentGusts()
      .then(setGusts)
      .catch(() => {});
    const t = window.setInterval(loadReports, 60_000);
    return () => window.clearInterval(t);
  }, [loadReports]);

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
  const wantRadar = has("radar");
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

  const drift = useMemo(() => (radarField ? radarDrift(radarField) : null), [radarField]);

  const timelineFrames = useMemo(() => {
    const past = frames.map((f) => new Date(f.time).getTime());
    if (!past.length) return [];
    const last = past[past.length - 1];
    if (!wantRadar || !drift) return past;
    return [...past, ...FORECAST_STEPS.map((m) => last + m * 60_000)];
  }, [frames, drift, wantRadar]);


  const historyCount = frames.length;
  const safeIndex = Math.min(index, Math.max(0, timelineFrames.length - 1));
  const forecastMinutes =
    safeIndex >= historyCount ? FORECAST_STEPS[safeIndex - historyCount] ?? 0 : 0;
  const forecastShift =
    forecastMinutes && drift
      ? { dLat: drift.dLatPerMin * forecastMinutes, dLon: drift.dLonPerMin * forecastMinutes }
      : null;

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
    <div className="relative flex h-[calc(100dvh-4rem)] w-full flex-col lg:flex-row">
      <div className="relative min-h-0 flex-1">
        {/* prepínač vrstiev */}
        <div className="pointer-events-none absolute inset-x-0 top-2 z-[600] flex justify-center px-2">
          <div className="pointer-events-auto flex gap-1 overflow-x-auto rounded-xl border border-border bg-background/90 p-1 shadow-lg backdrop-blur">
            {LAYERS.map((l) => (
              <button
                key={l.key}
                type="button"
                onClick={() => setLayer(l.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  layer === l.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent/50"
                }`}
              >
                <l.icon className="h-3.5 w-3.5" />
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <MapContainer
          center={[48.7, 19.5]}
          zoom={7}
          zoomControl={false}
          attributionControl={false}
          style={{ height: "100%", width: "100%", background: "transparent" }}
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

          {layer === "radar" && (
            <RadarLayer frames={frames} index={safeIndex} forecast={forecastShift} />
          )}
          {layer === "zrazky" && <PrecipLayer grid={grid} analysis={analysis} />}
          {layer === "blesky" && <LightningLayer strikes={strikes} />}
          {layer === "vietor" && <WindLayer gusts={gusts} />}
          {layer === "hlasenia" && (
            <ReportsLayer reports={reports} zoom={zoom} onSelect={setSelected} />
          )}
        </MapContainer>

        {/* časová os s nowcastom */}
        {layer === "radar" && timelineFrames.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-20 z-[600] px-3">
            <div className="pointer-events-auto mx-auto max-w-2xl rounded-xl border border-border bg-background/90 p-2 shadow-lg backdrop-blur">
              <MapTimeline
                frames={timelineFrames}
                index={safeIndex}
                onIndex={setIndex}
                loading={loading}
                holdLastMs={800}
              />
              <p className="mt-1 text-center text-[11px] text-muted-foreground">
                {forecastMinutes
                  ? `Predpoveď posunu radaru +${forecastMinutes} min${
                      drift ? ` · ${Math.round(drift.speedKmh)} km/h` : ""
                    }`
                  : "História radaru SHMÚ"}
              </p>
            </div>
          </div>
        )}

        <QuickReport
          point={point}
          picking={picking}
          onPick={setPicking}
          onUseGps={useGps}
          onDone={() => {
            setPoint(null);
            loadReports();
            setLayer("hlasenia");
          }}
          resolveOkres={resolveOkres}
        />
      </div>

      {/* bočný panel */}
      <aside className="w-full shrink-0 overflow-y-auto border-t border-border bg-background/60 p-3 lg:h-full lg:w-80 lg:border-l lg:border-t-0">
        <NowPanel storms={storms} strikes={strikes.length} reports={reports} onLayer={setLayer} />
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
