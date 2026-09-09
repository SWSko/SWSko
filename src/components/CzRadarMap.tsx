import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import CountryMapImageExport from "@/components/CountryMapImageExport";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { useT } from "@/i18n";

type Frame = { file: string; time: string };

const RADAR_BOUNDS: L.LatLngBoundsExpression = [
  [CHMI_RADAR_BOUNDS.south, CHMI_RADAR_BOUNDS.west],
  [CHMI_RADAR_BOUNDS.north, CHMI_RADAR_BOUNDS.east],
];

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

/** Radar ČHMÚ na mape českých okresov (rovnaký vzhľad ako slovenský radar). */
export default function CzRadarMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    let cancel = false;
    fetch("/data/cz-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  const load = () => {
    setLoading(true);
    fetch("/api/public/radar/chmi/frames")
      .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(-8);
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
    const t = window.setInterval(load, 10 * 60 * 1000);
    return () => window.clearInterval(t);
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
      img.src = `/api/public/radar/chmi/image?f=${encodeURIComponent(f.file)}`;
    }
    return () => {
      cancel = true;
    };
  }, [frames]);

  const times = useMemo(() => frames.map((f) => new Date(f.time).getTime()), [frames]);
  const activeTime = times.length ? times[Math.min(index, times.length - 1)] : null;
  const label = activeTime
    ? new Date(activeTime).toLocaleTimeString("sk-SK", {
        timeZone: "Europe/Prague",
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
            ? t("map.radar.dataUnavailable")
            : `${t("map.radar.chmiMosaic")}${label ? ` · ${label}` : ""}`}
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
          center={[49.8, 15.5]}
          zoom={7}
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
              url={`/api/public/radar/chmi/image?f=${encodeURIComponent(f.file)}`}
              bounds={RADAR_BOUNDS}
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
        <CountryMapImageExport country="CZ" kind="radar" />
      </div>
    </>
  );
}
