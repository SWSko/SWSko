import { logError } from "@/lib/log-error";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { SHMU_BOUNDS } from "@/lib/radar-image";

type ShmuFrame = { file: string; time: string };

const SHMU_LATLNG_BOUNDS: L.LatLngBoundsExpression = [
  [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
  [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
];

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [4, 4] });
    const onResize = () => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [4, 4] });
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [data, map]);
  return null;
}

function useWakeLock() {
  useEffect(() => {
    let released = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nav = navigator as any;
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try {
        if (!nav.wakeLock?.request) return;
        lock = await nav.wakeLock.request("screen");
      } catch {
        /* nepodporované – ignorujeme */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && !released) void request();
    };
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, []);
}

export default function RadarWidget({
  anim = false,
  ui = true,
  dark = false,
}: {
  anim?: boolean;
  ui?: boolean;
  dark?: boolean;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<ShmuFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const animRef = useRef<number | null>(null);

  useWakeLock();

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("RadarWidget"));
    return () => {
      cancel = true;
    };
  }, []);

  const load = () => {
    setLoading(true);
    fetch("/api/public/radar/shmu/frames")
      .then((r) => r.json() as Promise<{ frames?: ShmuFrame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(anim ? -8 : -1);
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
    const t = window.setInterval(load, 2 * 60 * 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  useEffect(() => {
    if (!anim || frames.length < 2) return;
    animRef.current = window.setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, 700);
    return () => {
      if (animRef.current) window.clearInterval(animRef.current);
    };
  }, [anim, frames.length]);

  const activeTime = useMemo(() => {
    const f = frames[Math.min(index, frames.length - 1)];
    return f ? new Date(f.time) : null;
  }, [frames, index]);

  const label = activeTime
    ? activeTime.toLocaleTimeString("sk-SK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "";

  return (
    <div
      className={`relative h-[100dvh] w-full overflow-hidden ${dark ? "bg-black" : "bg-map-surface"}`}
    >
      <MapContainer
        center={[48.7, 19.7]}
        zoom={7}
        style={{
          height: "100%",
          width: "100%",
          background: dark ? "#000" : "var(--map-surface)",
        }}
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
            url={`/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}`}
            bounds={SHMU_LATLNG_BOUNDS}
            opacity={i === index ? 0.9 : 0}
            zIndex={400 + i}
          />
        ))}

        {geo ? (
          <GeoJSON
            key="outline"
            data={geo}
            interactive={false}
            style={() => ({ color: "rgba(255,255,255,0.35)", weight: 1, fill: false })}
          />
        ) : null}
      </MapContainer>

      {ui ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-start justify-between gap-3 p-3">
          <span className="pointer-events-none inline-flex items-center gap-2 rounded-2xl border border-border/70 bg-card/85 px-4 py-2 text-lg font-bold tabular-nums text-foreground backdrop-blur">
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
            ) : (
              <RadarIcon className="h-5 w-5 text-sky-400" />
            )}
            {failed ? "Radar nedostupný" : label || "—"}
          </span>
          <button
            type="button"
            onClick={load}
            aria-label="Obnoviť radar"
            className="pointer-events-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-border/70 bg-card/85 text-foreground backdrop-blur active:scale-95"
          >
            <RefreshCw className={`h-6 w-6 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      ) : null}

      {ui ? (
        <span className="pointer-events-none absolute bottom-2 left-1/2 z-[500] -translate-x-1/2 rounded-full bg-card/70 px-3 py-1 text-[11px] text-muted-foreground backdrop-blur">
          Radar SHMÚ · swsko.sk
        </span>
      ) : null}
    </div>
  );
}
