import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import CountryMapImageExport from "@/components/CountryMapImageExport";
import { PL_RADAR_BOUNDS } from "@/lib/pl-districts";
import { OMSZ_BOUNDS } from "@/lib/hu-radar-bounds";
import { useT } from "@/i18n";

type Frame = { file: string; time: string };
type Country = "PL" | "HU";

const CONF: Record<
  Country,
  {
    geoUrl: string;
    view: string;
    tz: string;
    center: [number, number];
    zoom: number;
    bounds: { south: number; west: number; north: number; east: number };
    framesUrl: string;
    imageUrl: (file: string) => string;
    sourceKey: "operaPrecip" | "omszPrecip";
  }
> = {
  PL: {
    geoUrl: "/data/pl-districts.geojson",
    view: "pl",
    tz: "Europe/Warsaw",
    center: [52.1, 19.4],
    zoom: 6,
    bounds: PL_RADAR_BOUNDS,
    framesUrl: "/api/public/radar/opera/frames",
    imageUrl: (file) => `/api/public/radar/opera/image?b=pl&f=${encodeURIComponent(file)}`,
    sourceKey: "operaPrecip",
  },
  HU: {
    geoUrl: "/data/hu-districts.geojson",
    view: "hu",
    tz: "Europe/Budapest",
    center: [47.1, 19.4],
    zoom: 7,
    bounds: OMSZ_BOUNDS,
    framesUrl: "/api/public/radar/omsz/frames",
    imageUrl: (file) => `/api/public/radar/omsz/image?f=${encodeURIComponent(file)}`,
    sourceKey: "omszPrecip",
  },
};

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

/** Zrážkové pole z európskej mozaiky OPERA nad Poľskom / Maďarskom. */
export default function CountryRadarMap({ country }: { country: Country }) {
  const t = useT();
  const conf = CONF[country];
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);

  const radarBounds: L.LatLngBoundsExpression = [
    [conf.bounds.south, conf.bounds.west],
    [conf.bounds.north, conf.bounds.east],
  ];

  const imgUrl = (file: string) =>
    `/api/public/radar/opera/image?b=${conf.view}&f=${encodeURIComponent(file)}`;

  useEffect(() => {
    let cancel = false;
    setGeo(null);
    fetch(conf.geoUrl)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [conf.geoUrl]);

  const load = () => {
    setLoading(true);
    fetch("/api/public/radar/opera/frames")
      .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(-6);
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
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!frames.length) return;
    let cancel = false;
    setReady(0);
    let done = 0;
    for (const f of frames) {
      const img = new Image();
      img.onload = img.onerror = () => {
        done += 1;
        if (!cancel) setReady(done);
      };
      img.src = imgUrl(f.file);
    }
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frames, conf.view]);

  const times = useMemo(() => frames.map((f) => new Date(f.time).getTime()), [frames]);
  const activeTime = times.length ? times[Math.min(index, times.length - 1)] : null;
  const label = activeTime
    ? new Date(activeTime).toLocaleTimeString("sk-SK", {
        timeZone: conf.tz,
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <RadarIcon className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed
            ? t("map.radar.precipDataUnavailable")
            : `${t("map.radar.operaPrecip")}${label ? ` · ${label}` : ""}`}
        </span>
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[3/2]">
        <MapContainer
          center={conf.center}
          zoom={conf.zoom}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          zoomSnap={0.1}
        >
          {geo ? (
            <>
              <FitToBounds data={geo} />
              <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
            </>
          ) : null}

          {frames.map((f, i) => (
            <ImageOverlay
              key={f.file}
              url={imgUrl(f.file)}
              bounds={radarBounds}
              opacity={i === index ? 1 : 0}
              zIndex={400 + i}
              className="radar-overlay-vivid"
            />
          ))}

          {geo ? (
            <GeoJSON
              key="outline"
              data={geo}
              interactive={false}
              style={() => ({ color: "var(--district-stroke)", weight: 1, fill: false })}
            />
          ) : null}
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
        <CountryMapImageExport country={country} kind="radar" />
      </div>
    </>
  );
}
