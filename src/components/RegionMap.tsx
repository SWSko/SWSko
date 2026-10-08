import { useCallback, useEffect, useMemo, useState } from "react";
import type { TranslationKey } from "@/i18n/dictionaries";
type TFn = (k: TranslationKey, vars?: Record<string, string | number>) => string;
import { MapContainer, GeoJSON, ImageOverlay, Marker, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { CloudRain, Gauge, Loader2, MapPin, Thermometer, Waves, Wind, Zap, X } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { LightningLayer, ReportsLayer, WindLayer } from "@/components/mapa/layers";
import { useLightning } from "@/hooks/useLightning";
import { listReports, type Report } from "@/lib/reports.functions";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { INCA_BOUNDS } from "@/lib/at-radar-bounds";
import { PL_RADAR_BOUNDS } from "@/lib/pl-districts";
import { OMSZ_BOUNDS } from "@/lib/hu-radar-bounds";
import { WIND_LEVELS } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import type { StationReading } from "@/lib/station-types";
import RegionImageExport from "@/components/RegionImageExport";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";
import { FrontsLayer, PressureLayer } from "@/components/mapa/SynopticLayers";
import type { SynopticData } from "@/lib/synoptic";
import { Button } from "@/components/ui/button";


type LayerKey = "radar" | "blesky" | "vietor" | "hlasenia" | "teploty" | "tlak" | "fronty";

function useLayers(t: TFn): { key: LayerKey; label: string; icon: typeof Wind }[] {
  return [
    { key: "radar", label: t("map.layer.precip"), icon: CloudRain },
    { key: "blesky", label: t("map.layer.lightning"), icon: Zap },
    { key: "vietor", label: t("map.layer.wind"), icon: Wind },
    { key: "hlasenia", label: t("map.layer.reports"), icon: MapPin },
    { key: "teploty", label: t("map.layer.temps"), icon: Thermometer },
    { key: "tlak", label: t("map.layer.pressure"), icon: Gauge },
    { key: "fronty", label: t("map.layer.fronts"), icon: Waves },
  ];
}

const REGION_BBOX = { minLat: 45.5, maxLat: 55.2, minLon: 8.8, maxLon: 24.6 };

const GEO_URLS = [
  "/data/sk-districts.geojson",
  "/data/cz-districts.geojson",
  "/data/at-districts.geojson",
  "/data/pl-districts.geojson",
  "/data/hu-districts.geojson",
];

const OUTLINE_URLS = [
  "/data/sk-outline.geojson",
  "/data/cz-outline.geojson",
  "/data/at-outline.geojson",
  "/data/pl-outline.geojson",
  "/data/hu-outline.geojson",
];

function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

/** Rovnomerné preriedenie staníc, aby mapa ostala čitateľná. */
function thin(list: StationReading[], limit: number): StationReading[] {
  if (list.length <= limit) return list;
  const step = list.length / limit;
  const out: StationReading[] = [];
  for (let i = 0; i < limit; i++) out.push(list[Math.floor(i * step)]);
  return out;
}

function FitRegion({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [24, 24], animate: false });
    map.setMinZoom(map.getZoom());
    map.setMaxBounds(bounds.pad(0.15));
  }, [data, map]);
  return null;
}

function ZoomWatch({ onZoom }: { onZoom: (z: number) => void }) {
  useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  return null;
}

type Frame = { file: string; time: string };

function useLatestFrame(url: string): Frame | null {
  const [frame, setFrame] = useState<Frame | null>(null);
  useEffect(() => {
    let cancel = false;
    const load = () => {
      fetch(url)
        .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
        .then((d) => {
          const list = d.frames ?? [];
          if (!cancel && list.length) setFrame(list[list.length - 1]);
        })
        .catch(() => {});
    };
    load();
    const t = window.setInterval(load, 10 * 60_000);
    return () => {
      cancel = true;
      window.clearInterval(t);
    };
  }, [url]);
  return frame;
}

/** Veľká spoločná mapa Slovenska, Česka a Rakúska so všetkými vrstvami. */
export default function RegionMap() {
  const t = useT();
  const LAYERS = useLayers(t);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [outlines, setOutlines] = useState<FeatureCollection | null>(null);
  const [active, setActive] = useState<LayerKey[]>([
    "radar",
    "blesky",
    "vietor",
    "hlasenia",
    "teploty",
  ]);
  const has = (k: LayerKey) => active.includes(k);
  const toggle = (k: LayerKey) =>
    setActive((prev) => {
      if (prev.includes(k)) return prev.filter((x) => x !== k);
      const isSynoptic = k === "tlak" || k === "fronty";
      if (isSynoptic) {
        const currentSynoptic = prev.filter((x) => x === "tlak" || x === "fronty");
        return [...currentSynoptic, k];
      }
      return [...prev.filter((x) => x !== "tlak" && x !== "fronty"), k];
    });

  const [zoom, setZoom] = useState(6);
  const [reports, setReports] = useState<Report[]>([]);
  const [gusts, setGusts] = useState<WindGust[]>([]);
  const [temps, setTemps] = useState<StationReading[]>([]);
  const [selected, setSelected] = useState<Report[] | null>(null);
  const [synoptic, setSynoptic] = useState<SynopticData | null>(null);
  const [synopticError, setSynopticError] = useState(false);
  const [synopticIndex, setSynopticIndex] = useState(0);

  useEffect(() => {
    if (!has("tlak") && !has("fronty")) return;
    let alive = true;
    setSynopticError(false);
    fetch("/api/public/weather/synoptic")
      .then(async (response) => {
        if (!response.ok) throw new Error("synoptic unavailable");
        return response.json() as Promise<SynopticData>;
      })
      .then((data) => {
        if (alive) setSynoptic(data);
      })
      .catch(() => {
        if (alive) setSynopticError(true);
      });
    return () => {
      alive = false;
    };
  }, [active]);

  const synopticFrame = synoptic?.frames[Math.min(synopticIndex, (synoptic?.frames.length ?? 1) - 1)] ?? null;

  useEffect(() => {
    let alive = true;
    Promise.all(GEO_URLS.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>)))
      .then((sets) => {
        if (!alive) return;
        setGeo({
          type: "FeatureCollection",
          features: sets.flatMap((s) => s.features ?? []),
        });
      })
      .catch(() => {});
    Promise.all(
      OUTLINE_URLS.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>)),
    )
      .then((sets) => {
        if (!alive) return;
        setOutlines({
          type: "FeatureCollection",
          features: sets.flatMap((s) => s.features ?? []),
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const strikes = useLightning(true, false, undefined, undefined, REGION_BBOX);

  const loadReports = useCallback(() => {
    Promise.all([
      listReports({ data: { country: "SK" } }),
      listReports({ data: { country: "CZ" } }),
      listReports({ data: { country: "AT" } }),
      listReports({ data: { country: "PL" } }),
      listReports({ data: { country: "HU" } }),
    ])
      .then((sets) => setReports(sets.flat()))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadReports();
    const t = window.setInterval(loadReports, 60_000);
    return () => window.clearInterval(t);
  }, [loadReports]);

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([
        listRecentGusts(),
        getCzStations(),
        getAtStations(),
        getPlStations(),
        getHuStations(),
        getSkObservations(),
      ])
        .then(([sk, cz, at, pl, hu, obs]) => {
          if (!alive) return;
          const foreign: WindGust[] = [...cz.stations, ...at.stations, ...pl.stations, ...hu.stations]
            .filter((s) => s.lat != null && s.lon != null && (s.gust ?? 0) >= WIND_LEVELS.report)
            .map((s) => ({
              id: `${s.id}`,
              stationId: 0,
              name: s.name,
              lat: Number(s.lat),
              lon: Number(s.lon),
              okres: s.okres || null,
              gust: Number(s.gust),
              measuredAt: s.obsTime,
            }) as unknown as WindGust);
          setGusts([...sk, ...foreign]);

          const all: StationReading[] = [
            ...obs,
            ...cz.stations.filter((s) => s.tempRanked),
            ...at.stations.filter((s) => s.tempRanked),
            ...pl.stations.filter((s) => s.tempRanked),
            ...hu.stations.filter((s) => s.tempRanked),
          ].filter((s) => typeof s.lat === "number" && typeof s.lon === "number");
          setTemps(all);
        })
        .catch(() => {});
    };
    load();
    const t = window.setInterval(load, 10 * 60_000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const shmu = useLatestFrame("/api/public/radar/shmu/frames");
  const chmi = useLatestFrame("/api/public/radar/chmi/frames");
  const inca = useLatestFrame("/api/public/radar/opera/frames");
  const omsz = useLatestFrame("/api/public/radar/omsz/frames");

  const shownTemps = useMemo(() => {
    const z = Math.floor(zoom);
    const limit = z <= 6 ? 60 : z === 7 ? 70 : z === 8 ? 120 : z === 9 ? 200 : Infinity;
    if (!Number.isFinite(limit)) return temps;
    return thin(temps, limit as number);
  }, [temps, zoom]);

  if (!geo) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex w-full flex-col">
      <div className="grid grid-cols-4 gap-1 border-b border-border bg-background/80 p-1.5 backdrop-blur sm:flex sm:items-center sm:gap-1.5 sm:px-2 sm:py-2">
        {LAYERS.map((l) => {
          const on = has(l.key);
          return (
            <button
              key={l.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(l.key)}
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
        <RegionImageExport
          input={() => ({
            layers: active,
            reports,
            gusts: gusts
              .filter((g) => g.lat != null && g.lon != null)
              .map((g) => ({
                lat: Number(g.lat),
                lon: Number(g.lon),
                gust: Number(g.gust),
                name: g.name,
              })),
            strikes: strikes.map((s) => ({ lat: s.lat, lon: s.lon })),
            temps: shownTemps.map((t) => ({
              lat: t.lat as number,
              lon: t.lon as number,
              temp: t.temp,
            })),
            synopticFrame,
          })}
        />
      </div>


      <div className="relative h-[62dvh] sm:h-[72dvh]">
        {(has("tlak") || has("fronty")) && !synoptic ? (
          <div className="absolute left-1/2 top-3 z-[500] -translate-x-1/2 rounded-md border border-border bg-background/95 px-3 py-2 text-xs text-muted-foreground shadow-elegant">
            {synopticError ? t("map.synoptic.unavailable") : t("map.synoptic.loading")}
          </div>
        ) : null}
        <MapContainer
          center={[50.0, 17.5]}
          zoom={6}
          zoomControl
          zoomSnap={0.1}
          zoomDelta={0.5}
          attributionControl={false}
          style={{ position: "absolute", inset: 0, background: "var(--map-canvas)" }}
          className="reports-map"
        >
          <FitRegion data={geo} />
          <ZoomWatch onZoom={setZoom} />
          <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
          {outlines && (
            <GeoJSON
              data={outlines}
              interactive={false}
              style={() => ({
                color: "#ffffff",
                weight: 2.5,
                opacity: 0.9,
                fill: false,
              })}
            />
          )}

          {has("radar") && shmu ? (
            <ImageOverlay
              url={`/api/public/radar/shmu/image?f=${encodeURIComponent(shmu.file)}`}
              bounds={[
                [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
                [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
              ]}
              opacity={1}
              zIndex={410}
              className="radar-overlay-vivid"
            />
          ) : null}
          {has("radar") && chmi ? (
            <ImageOverlay
              url={`/api/public/radar/chmi/image?f=${encodeURIComponent(chmi.file)}`}
              bounds={[
                [CHMI_RADAR_BOUNDS.south, CHMI_RADAR_BOUNDS.west],
                [CHMI_RADAR_BOUNDS.north, CHMI_RADAR_BOUNDS.east],
              ]}
              opacity={0.9}
              zIndex={409}
              className="radar-overlay-vivid"
            />
          ) : null}
          {has("radar") && inca ? (
            <ImageOverlay
              url={`/api/public/radar/opera/image?b=at&f=${encodeURIComponent(inca.file)}`}
              bounds={[
                [INCA_BOUNDS.south, INCA_BOUNDS.west],
                [INCA_BOUNDS.north, INCA_BOUNDS.east],
              ]}
              opacity={0.9}
              zIndex={408}
              className="radar-overlay-vivid"
            />
          ) : null}

          {has("radar") && inca ? (
            <ImageOverlay
              url={`/api/public/radar/opera/image?b=pl&f=${encodeURIComponent(inca.file)}`}
              bounds={[
                [PL_RADAR_BOUNDS.south, PL_RADAR_BOUNDS.west],
                [PL_RADAR_BOUNDS.north, PL_RADAR_BOUNDS.east],
              ]}
              opacity={0.9}
              zIndex={407}
              className="radar-overlay-vivid"
            />
          ) : null}
          {has("radar") && omsz ? (
            <ImageOverlay
              url={`/api/public/radar/omsz/image?f=${encodeURIComponent(omsz.file)}`}
              bounds={[
                [OMSZ_BOUNDS.south, OMSZ_BOUNDS.west],
                [OMSZ_BOUNDS.north, OMSZ_BOUNDS.east],
              ]}
              opacity={0.9}
              zIndex={406}
              className="radar-overlay-vivid"
            />
          ) : null}

          {has("blesky") && <LightningLayer strikes={strikes} />}
          {has("vietor") && <WindLayer gusts={gusts} />}
          {has("hlasenia") && (
            <ReportsLayer reports={reports} zoom={zoom} onSelect={setSelected} />
          )}
          {has("teploty") &&
            shownTemps.map((r) => (
              <Marker
                key={`t-${r.id}`}
                position={[r.lat as number, r.lon as number]}
                icon={L.divIcon({
                  className: "sws-temp-label",
                  html: `<span style="color:${tempColor(r.temp)};font-weight:800">${r.temp.toFixed(0)}°</span>`,
                  iconSize: [40, 18],
                  iconAnchor: [20, 9],
                })}
              />
            ))}
          <Pane name="synoptic" style={{ zIndex: 450 }}>
            {has("tlak") && synopticFrame ? <PressureLayer frame={synopticFrame} /> : null}
            {has("fronty") && synopticFrame ? <FrontsLayer frame={synopticFrame} /> : null}
          </Pane>
        </MapContainer>
      </div>

      {(has("tlak") || has("fronty")) ? (
        <div className="border-t border-border bg-background/95 px-2 py-2 sm:px-4">
          {synoptic ? (
            <>
              <div className="flex gap-1 overflow-x-auto pb-1">
                {synoptic.frames.map((frame, index) => (
                  <Button
                    key={frame.validTime}
                    type="button"
                    variant={index === synopticIndex ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSynopticIndex(index)}
                    className="h-8 shrink-0 px-3 text-xs"
                  >
                    {frame.offsetHours === 0 ? t("map.synoptic.now") : `+${frame.offsetHours} h`}
                  </Button>
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>
                  {t("map.synoptic.valid")} {new Date(synopticFrame?.validTime ?? "").toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
                <span>{t("map.synoptic.source")}</span>
              </div>
              {has("fronty") ? (
                <p className="mt-1 text-[11px] text-muted-foreground">{t("map.synoptic.disclaimer")}</p>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              {synopticError ? t("map.synoptic.unavailable") : t("map.synoptic.loading")}
            </p>
          )}
        </div>
      ) : null}

      {selected && (
        <div className="absolute inset-y-0 right-0 z-[700] w-full max-w-sm overflow-y-auto border-l border-border bg-background/95 p-4 shadow-2xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {selected.length === 1 ? t("map.report") : t("map.reportsCount", { count: selected.length })}
            </h2>
            <button
              type="button"
              aria-label={t("common.close")}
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
                    <span>{javLabel(r.typ_javu, t)}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleTimeString("sk-SK", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.lokalita}
                    {r.okres ? ` · ${t("map.district")} ${r.okres}` : ""}
                  </p>
                  {r.text_hlasenia ? <p className="mt-2 text-sm">{r.text_hlasenia}</p> : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
