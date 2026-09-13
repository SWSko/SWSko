import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TranslationKey } from "@/i18n/dictionaries";
type TFn = (k: TranslationKey, vars?: Record<string, string | number>) => string;
import {
  MapContainer,
  GeoJSON,
  ImageOverlay,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { CloudRain, Loader2, MapPin, Thermometer, Wind, Zap, X } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { LightningLayer, ReportsLayer, WindLayer } from "@/components/mapa/layers";
import { useLightning } from "@/hooks/useLightning";
import { listReports, type Report } from "@/lib/reports.functions";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { INCA_BOUNDS } from "@/lib/at-radar-bounds";
import { WIND_LEVELS } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import type { StationReading } from "@/lib/station-types";
import RegionImageExport from "@/components/RegionImageExport";
import { OPERA_VIEW_BOUNDS } from "@/lib/euro-radar-bounds";
import { SCOPE_BBOX, SCOPE_GEO, type MapScope } from "@/lib/map-scope";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";

type EuObservationDto = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  temp: number | null;
  gust: number | null;
  time: string | null;
};

async function loadEuObservations(): Promise<EuObservationDto[]> {
  const response = await fetch("/api/public/weather/europe");
  if (!response.ok) throw new Error(`European observations returned ${response.status}`);
  const data: unknown = await response.json();
  return Array.isArray(data) ? (data as EuObservationDto[]) : [];
}


type LayerKey = "radar" | "blesky" | "vietor" | "hlasenia" | "teploty";

function useLayers(t: TFn): { key: LayerKey; label: string; icon: typeof Wind }[] {
  return [
    { key: "radar", label: t("map.layer.precip"), icon: CloudRain },
    { key: "blesky", label: t("map.layer.lightning"), icon: Zap },
    { key: "vietor", label: t("map.layer.wind"), icon: Wind },
    { key: "hlasenia", label: t("map.layer.reports"), icon: MapPin },
    { key: "teploty", label: t("map.layer.temps"), icon: Thermometer },
  ];
}

const SCOPE_CENTER: Record<MapScope, [number, number]> = {
  SK: [48.7, 19.5],
  CE: [48.6, 15.5],
  EU: [52, 15],
};

const SCOPE_ZOOM: Record<MapScope, number> = { SK: 7, CE: 6, EU: 4 };

function tempColor(t: number): string {
  if (t <= -10) return "#818cf8";
  if (t <= 0) return "#38bdf8";
  if (t <= 10) return "#22d3ee";
  if (t <= 18) return "#34d399";
  if (t <= 25) return "#fbbf24";
  if (t <= 32) return "#fb923c";
  return "#ef4444";
}

/** Najdôležitejšie európske mestá — zobrazujú sa ako prvé aj pri veľkom oddialení. */
const MAJOR_CITIES = new Set([
  "London",
  "Paris",
  "Madrid",
  "Lisbon",
  "Barcelona",
  "Rome",
  "Milan",
  "Naples",
  "Berlin",
  "Munich",
  "Hamburg",
  "Frankfurt am Main",
  "Cologne",
  "Amsterdam",
  "Brussels",
  "Zürich",
  "Geneva",
  "Vienna",
  "Prague",
  "Bratislava",
  "Budapest",
  "Warsaw",
  "Kraków",
  "Gdańsk",
  "Ljubljana",
  "Zagreb",
  "Belgrade",
  "Sarajevo",
  "Skopje",
  "Tirana",
  "Athens",
  "Thessaloniki",
  "Sofia",
  "Bucharest",
  "Chisinau",
  "Kyiv",
  "Lviv",
  "Odessa",
  "Minsk",
  "Vilnius",
  "Riga",
  "Tallinn",
  "Helsinki",
  "Stockholm",
  "Göteborg",
  "Oslo",
  "Bergen",
  "Copenhagen",
  "Dublin",
  "Edinburgh",
  "Manchester",
  "Reykjavík",
  "Moscow",
  "Saint Petersburg",
  "Istanbul",
  "Ankara",
  "Valletta",
  "Palermo",
  "Seville",
  "Bilbao",
  "Porto",
  "Toulouse",
  "Marseille",
  "Lyon",
  "Nantes",
  "Bordeaux",
  "Tromsø",
  "Murmansk",
  "Rovaniemi",
]);

/**
 * Priestorovo rovnomerný výber staníc — mapa sa nezahltí a body pokryjú celú oblasť.
 * Najdôležitejšie mestá majú prednosť pred ostatnými v tej istej bunke mriežky.
 */
function spread(list: StationReading[], limit: number): StationReading[] {
  if (list.length <= limit) return list;
  const lats = list.map((s) => s.lat as number);
  const lons = list.map((s) => s.lon as number);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const cells = Math.max(2, Math.ceil(Math.sqrt(limit * 1.6)));
  const dLat = (maxLat - minLat) / cells || 1;
  const dLon = (maxLon - minLon) / cells || 1;
  const ranked = [...list].sort(
    (a, b) => Number(MAJOR_CITIES.has(b.name)) - Number(MAJOR_CITIES.has(a.name)),
  );
  const taken = new Map<string, StationReading>();
  const rest: StationReading[] = [];
  for (const s of ranked) {
    const key = `${Math.floor(((s.lat as number) - minLat) / dLat)}:${Math.floor(((s.lon as number) - minLon) / dLon)}`;
    if (!taken.has(key)) taken.set(key, s);
    else rest.push(s);
  }
  const out = [...taken.values()].slice(0, limit);
  for (const s of rest) {
    if (out.length >= limit) break;
    out.push(s);
  }
  return out;
}

function FitRegion({ data, box }: { data: FeatureCollection; box?: L.LatLngBoundsExpression }) {
  const map = useMap();
  const done = useRef<string>("");
  useEffect(() => {
    const bounds = box ? L.latLngBounds(box as L.LatLngBoundsLiteral) : L.geoJSON(data).getBounds();
    const sig = bounds.toBBoxString();
    if (done.current === sig) return; // prispôsobiť výrez len raz pre danú oblasť
    done.current = sig;
    map.fitBounds(bounds, { padding: [24, 24], animate: false });
    map.setMinZoom(Math.max(2, map.getZoom() - 0.5));
    map.setMaxBounds(bounds.pad(0.5));
  }, [data, box, map]);
  return null;
}


function ZoomWatch({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()) });
  useEffect(() => {
    onZoom(map.getZoom());
    const report = () => onZoom(map.getZoom());
    map.on("moveend", report);
    return () => {
      map.off("moveend", report);
    };
  }, [map, onZoom]);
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

/** Veľká spoločná mapa pre zvolenú oblasť (Slovensko, Stredná Európa, celá Európa). */
export default function RegionMap({
  scope = "CE",
  focus,
}: {
  scope?: MapScope;
  focus?: LayerKey;
} = {}) {
  const t = useT();
  const LAYERS = useLayers(t);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [outlines, setOutlines] = useState<FeatureCollection | null>(null);
  const [active, setActive] = useState<LayerKey[]>(
    focus ? [focus] : ["radar", "blesky", "vietor", "hlasenia", "teploty"],
  );
  const has = (k: LayerKey) => active.includes(k);
  const toggle = (k: LayerKey) =>
    setActive((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));

  const [zoom, setZoom] = useState(6);
  const [reports, setReports] = useState<Report[]>([]);
  const [gusts, setGusts] = useState<WindGust[]>([]);
  const [temps, setTemps] = useState<StationReading[]>([]);
  const [selected, setSelected] = useState<Report[] | null>(null);

  const geoUrls = SCOPE_GEO[scope].districts;
  const outlineUrls = SCOPE_GEO[scope].outlines;

  useEffect(() => {
    let alive = true;
    setGeo(null);
    setOutlines(null);
    Promise.all(geoUrls.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>)))
      .then((sets) => {
        if (!alive) return;
        setGeo({
          type: "FeatureCollection",
          features: sets.flatMap((s) => s.features ?? []),
        });
      })
      .catch(() => {});
    Promise.all(
      outlineUrls.map((u) => fetch(u).then((r) => r.json() as Promise<FeatureCollection>)),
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const strikes = useLightning(true, false, undefined, undefined, SCOPE_BBOX[scope]);

  const loadReports = useCallback(() => {
    const countries = scope === "SK" ? (["SK"] as const) : (["SK", "CZ", "AT"] as const);
    Promise.all(countries.map((c) => listReports({ data: { country: c } })))
      .then((sets) => setReports(sets.flat()))
      .catch(() => {});
  }, [scope]);

  useEffect(() => {
    loadReports();
    const t = window.setInterval(loadReports, 60_000);
    return () => window.clearInterval(t);
  }, [loadReports]);

  useEffect(() => {
    let alive = true;
    const load = () => {
      const eu = scope === "EU" ? loadEuObservations() : Promise.resolve([] as EuObservationDto[]);
      const foreignReq =
        scope === "SK"
          ? Promise.resolve([{ stations: [] }, { stations: [] }] as const)
          : Promise.all([getCzStations(), getAtStations()]);
      Promise.all([
        listRecentGusts().catch(() => [] as WindGust[]),
        foreignReq.catch(() => [{ stations: [] }, { stations: [] }] as const),
        getSkObservations().catch(() => [] as StationReading[]),
        eu.catch(() => [] as EuObservationDto[]),
      ])
        .then(([sk, [cz, at], obs, euRows]) => {
          if (!alive) return;
          const foreign: WindGust[] = [...cz.stations, ...at.stations]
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
          const euGusts: WindGust[] = euRows
            .filter((r) => (r.gust ?? 0) >= WIND_LEVELS.report)
            .map((r) => ({
              id: `eu-${r.id}`,
              stationId: 0,
              name: r.name,
              lat: r.lat,
              lon: r.lon,
              okres: null,
              gust: Number(r.gust),
              measuredAt: r.time ?? new Date().toISOString(),
            }) as unknown as WindGust);
          setGusts([...sk, ...foreign, ...euGusts]);

          const euTemps: StationReading[] = euRows
            .filter((r) => r.temp != null)
            .map((r) => ({
              id: `eu-${r.id}`,
              name: r.name,
              temp: Number(r.temp),
              obsTime: r.time ?? new Date().toISOString(),
              lat: r.lat,
              lon: r.lon,
              source: "METAR" as const,
            }));
          const all: StationReading[] = [
            ...obs,
            ...cz.stations.filter((s) => s.tempRanked),
            ...at.stations.filter((s) => s.tempRanked),
            ...euTemps,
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
  }, [scope]);

  const fitBox = useMemo<L.LatLngBoundsExpression | undefined>(
    () =>
      scope === "EU"
        ? [
            [SCOPE_BBOX.EU.minLat, SCOPE_BBOX.EU.minLon],
            [SCOPE_BBOX.EU.maxLat, SCOPE_BBOX.EU.maxLon],
          ]
        : undefined,
    [scope],
  );

  const shmu = useLatestFrame("/api/public/radar/shmu/frames");

  const chmi = useLatestFrame("/api/public/radar/chmi/frames");
  const inca = useLatestFrame("/api/public/radar/opera/frames");
  const opera = scope === "EU" ? inca : null;

  const shownTemps = useMemo(() => {
    const z = Math.floor(zoom);
    if (scope === "EU") {
      // Pri oddialení len európske mestá, po priblížení pribúdajú aj národné stanice.
      const pool = z <= 5 ? temps.filter((s) => String(s.id).startsWith("eu-")) : temps;
      const limit = z <= 3 ? 40 : z === 4 ? 65 : z === 5 ? 110 : z === 6 ? 170 : z === 7 ? 260 : z === 8 ? 380 : Infinity;
      return Number.isFinite(limit) ? spread(pool, limit as number) : pool;
    }
    const limit = z <= 6 ? 40 : z === 7 ? 70 : z === 8 ? 120 : z === 9 ? 200 : Infinity;
    if (!Number.isFinite(limit)) return temps;
    return spread(temps, limit as number);
  }, [temps, zoom, scope]);


  if (!geo) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex w-full flex-col">
      <div className="grid grid-cols-5 gap-1 border-b border-border bg-background/80 p-1.5 backdrop-blur sm:flex sm:items-center sm:gap-1.5 sm:px-2 sm:py-2">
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
          })}
        />
      </div>


      <div className="relative h-[62dvh] sm:h-[72dvh]">
        <MapContainer
          center={SCOPE_CENTER[scope]}
          zoom={SCOPE_ZOOM[scope]}
          zoomControl
          zoomSnap={0.1}
          zoomDelta={0.5}
          attributionControl={false}
          style={{ position: "absolute", inset: 0, background: "var(--map-canvas)" }}
          className="reports-map"
        >
          <FitRegion data={geo} box={fitBox} />

          <ZoomWatch onZoom={setZoom} />
          {scope === "EU" && (
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="&copy; OpenStreetMap contributors"
              className="osm-dark-tiles"
              zIndex={100}
            />
          )}
          <GeoJSON
            data={geo}
            style={() =>
              scope === "EU"
                ? { color: "#94a3b8", weight: 0.8, opacity: 0.7, fill: false }
                : { ...DISTRICT_BASE_STYLE }
            }
            interactive={scope !== "EU"}
          />
          {scope === "EU" && (
            <TileLayer
              url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              attribution="Esri, HERE, Garmin"
              zIndex={650}
            />
          )}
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

          {has("radar") && opera ? (
            <ImageOverlay
              url={`/api/public/radar/opera/image?f=${encodeURIComponent(opera.file)}`}
              bounds={[
                [OPERA_VIEW_BOUNDS.south, OPERA_VIEW_BOUNDS.west],
                [OPERA_VIEW_BOUNDS.north, OPERA_VIEW_BOUNDS.east],
              ]}
              opacity={0.95}
              zIndex={407}
              className="radar-overlay-vivid"
            />
          ) : null}
          {has("radar") && scope !== "EU" && shmu ? (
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
          {has("radar") && scope === "CE" && chmi ? (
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
          {has("radar") && scope === "CE" && inca ? (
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
        </MapContainer>
      </div>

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
