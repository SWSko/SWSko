// @refresh reset
// Leaflet instances must be remounted, not retained after Fast Refresh cleanup.
import { logError } from "@/lib/log-error";
import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MapContainer, GeoJSON, ImageOverlay, Pane, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import RadarImageExport from "@/components/RadarImageExport";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { FitArea, MapAreaToggle } from "@/components/MapArea";
import { mapAspectClass, useMapArea } from "@/lib/map-area";
import { useT } from "@/i18n";
import RadarProductToggle from "@/components/RadarProductToggle";
import { radarProductQuery, useRadarProduct } from "@/hooks/useRadarProduct";

type ShmuFrame = { file: string; time: string };

const SHMU_LATLNG_BOUNDS: L.LatLngBoundsExpression = [
  [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
  [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
];

/** Radar SHMÚ na našej statickej mape okresov (rovnaký vzhľad ako blesky/vietor/hlásenia). */
export default function RadarStaticMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<ShmuFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  /** Úspešne načítané snímky (súbor → URL, aj s prípadným „&r=“ po opakovaní). */
  const [loaded, setLoaded] = useState<Record<string, string>>({});
  const ready = frames.filter((f) => loaded[f.file]).length;
  const [area, setArea] = useMapArea();
  const [product, setProduct] = useRadarProduct();
  const navigate = useNavigate();

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("RadarStaticMap"));
    return () => {
      cancel = true;
    };
  }, []);

  const load = () => {
    setLoading(true);
    fetch(`/api/public/radar/shmu/frames${radarProductQuery(product)}`)
      .then((r) => r.json() as Promise<{ frames?: ShmuFrame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(-12);
        if (!list.length) {
          setFailed(true);
          return;
        }
        setFailed(false);
        setFrames(list);
        setIndex(list.length - 1);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  // Predné načítanie snímkov. Server prvý raz kreslí PNG zo surových dát SHMÚ (pomalé),
  // preto najnovší snímok ide prvý, ostatné po dvoch a zlyhané sa skúsia znova –
  // inak pri studenom serveri ostala mapa prázdna, kým sa stránka neotvorila znova.
  useEffect(() => {
    if (!frames.length) return;
    let cancel = false;
    const queue = [...frames].reverse();
    const fetchOne = (f: ShmuFrame, attempt = 0): Promise<void> =>
      new Promise((resolve) => {
        const url = `/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}${attempt ? `&r=${attempt}` : ""}`;
        const img = new Image();
        img.onload = () => {
          if (!cancel) setLoaded((m) => (m[f.file] ? m : { ...m, [f.file]: url }));
          resolve();
        };
        img.onerror = () => {
          if (cancel || attempt >= 3) return resolve();
          window.setTimeout(
            () => void fetchOne(f, attempt + 1).then(resolve),
            1500 * (attempt + 1),
          );
        };
        img.src = url;
      });
    const worker = async () => {
      while (!cancel && queue.length) await fetchOne(queue.shift()!);
    };
    void Promise.all([worker(), worker()]);
    return () => {
      cancel = true;
    };
  }, [frames]);

  // kým sa zvolený snímok nenačíta, ukáž najbližší starší načítaný
  let shownIndex = Math.min(index, frames.length - 1);
  while (shownIndex > 0 && !loaded[frames[shownIndex]!.file]) shownIndex--;

  const times = useMemo(() => frames.map((f) => new Date(f.time).getTime()), [frames]);
  const activeTime = times.length ? times[Math.min(index, times.length - 1)] : null;
  const label = activeTime
    ? new Date(activeTime).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <>
      <MapAreaToggle
        area={area}
        onChange={setArea}
        extra={{
          label: "Európa",
          active: false,
          onSelect: () => void navigate({ to: "/radar-europa" }),
        }}
      />

      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <RadarIcon className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed
            ? t("map.radar.dataUnavailable")
            : `${t("map.radar.shmuMosaic")}${label ? ` · ${label}` : ""}`}
        </span>
        <RadarProductToggle value={product} onChange={setProduct} />
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      <div
        className={`relative w-full overflow-hidden rounded-xl border border-border bg-map-surface ${mapAspectClass(area)}`}
      >
        <MapContainer
          center={[48.7, 19.7]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl
          attributionControl={false}
          dragging
          scrollWheelZoom={false}
          doubleClickZoom
          touchZoom
          zoomAnimation={false}
          boxZoom={false}
          keyboard={false}
          maxZoom={12}
          zoomSnap={0.1}
        >
          {geo ? (
            <>
              <FitArea geo={geo} area={area} />
              <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
            </>
          ) : null}

          {frames.map((f, i) =>
            loaded[f.file] ? (
              <ImageOverlay
                key={f.file}
                url={loaded[f.file]!}
                bounds={SHMU_LATLNG_BOUNDS}
                opacity={i === shownIndex ? 1 : 0}
                zIndex={400 + i}
                className="radar-overlay-vivid"
              />
            ) : null,
          )}

          {geo ? (
            <GeoJSON
              key="outline"
              data={geo}
              interactive={false}
              style={() => ({
                color: "var(--district-stroke)",
                weight: 1,
                fill: false,
              })}
            />
          ) : null}
          {area === "region" ? (
            // hranice štátov a názvy miest v okolí
            <Pane name="radar-labels" style={{ zIndex: 640, pointerEvents: "none" }}>
              <TileLayer
                url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                attribution="Esri, HERE, Garmin"
                maxZoom={10}
              />
            </Pane>
          ) : null}
          <MapFullscreen />
        </MapContainer>
      </div>

      <MapTimeline
        frames={times}
        index={index}
        onIndex={setIndex}
        loading={loading || (frames.length > 0 && ready < frames.length)}
        holdLastMs={1200}
      />
      {frames.length > 0 && ready < frames.length ? (
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          {t("map.radar.preparingAnimation")} {ready}/{frames.length}
        </p>
      ) : null}

      <div className="mt-3 flex justify-center">
        <RadarImageExport area={area} product={product} />
      </div>
    </>
  );
}
