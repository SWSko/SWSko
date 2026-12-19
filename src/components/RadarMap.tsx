import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, LayerGroup, WMSTileLayer, ImageOverlay } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { Play, Pause, StepBack, StepForward, Cloud } from "lucide-react";
import { useT } from "@/i18n";
import { useRadarMotion } from "@/hooks/useRadarMotion";
import { radarDrift } from "@/lib/radar-motion";
import { nowcastOffsets, shiftBounds } from "@/lib/radar-nowcast";

// Fix default icon
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

type Frame = { path: string; time: number };
type ApiResp = {
  host: string;
  radar: { past: Frame[]; nowcast: Frame[] };
};

type ShmuFrame = { file: string; time: string };
type RadarSource = "shmu" | "rainviewer";

const SLOVAKIA_CENTER: [number, number] = [48.7, 19.7];
const SHMU_IMG_BOUNDS: [[number, number], [number, number]] = [
  [46.04688049237037, 13.6],
  [50.7, 23.804495372410756],
];
const COLOR_SCHEME = 2; // Universal Blue-Green-Red
/** RainViewer má radarové dlaždice natívne po zoom 8 — vyššie ich Leaflet doťahuje škálovaním */
const RADAR_MAX_NATIVE_ZOOM = 8;

/** Najnovší dostupný 10-minútový snímok MTG (s rezervou na spracovanie dát) */
function latestSatTime(now = Date.now()): string {
  const t = now - 20 * 60 * 1000;
  const d = new Date(Math.floor(t / (10 * 60 * 1000)) * 10 * 60 * 1000);
  return d.toISOString().slice(0, 19) + "Z";
}

export default function RadarMap() {
  const t = useT();
  const [host, setHost] = useState<string>("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [clouds, setClouds] = useState(false);
  const [satTime, setSatTime] = useState(() => latestSatTime());
  const timerRef = useRef<number | null>(null);
  const [source, setSource] = useState<RadarSource>("shmu");
  const [shmuFrames, setShmuFrames] = useState<ShmuFrame[]>([]);
  const [shmuIndex, setShmuIndex] = useState(0);
  // po načítaní zoznamu krátko počkáme, kým sa stiahne najnovší snímok,
  // a až potom pripojíme historické snímky (paralelne sa nesťahujú všetky)
  const [historyReady, setHistoryReady] = useState(false);
  // odhad +15 až +60 min posunom posledného snímku SHMÚ podľa pohybu zrážok
  const radarField = useRadarMotion(source === "shmu");
  const offsets = useMemo(
    () => nowcastOffsets(radarField ? radarDrift(radarField) : null),
    [radarField],
  );
  const shmuCount = shmuFrames.length ? shmuFrames.length + offsets.length : 0;
  const nowcast =
    source === "shmu" && shmuIndex >= shmuFrames.length && shmuFrames.length > 0
      ? (offsets[shmuIndex - shmuFrames.length] ?? null)
      : null;

  // radarová mozaika SHMÚ (opendata) – presnejšia nad územím SR
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/public/radar/shmu/frames")
        .then((r) => r.json() as Promise<{ frames?: ShmuFrame[] }>)
        .then((d) => {
          if (cancelled) return;
          const list = (d.frames ?? []).slice(-5);
          if (!list.length) {
            setSource("rainviewer");
            return;
          }
          setShmuFrames(list);
          setShmuIndex(list.length - 1);
          // história až po krátkej pauze, nech server najprv doručí najnovší snímok
          window.setTimeout(() => {
            if (!cancelled) setHistoryReady(true);
          }, 1200);
        })
        .catch(() => {
          if (!cancelled) setSource("rainviewer");
        });
    };
    load();
    const id = window.setInterval(load, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  // satelitná vrstva sa obnovuje každých 5 minút (a čas v URL rozbíja cache)
  useEffect(() => {
    const id = window.setInterval(() => setSatTime(latestSatTime()), 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const hour = new Date().getHours();
  const daylight = hour >= 5 && hour < 20;
  const wmsParams = useMemo(
    () => ({
      layers: daylight ? "mtg_fd:vis06_hrfi" : "mtg_fd:ir105_hrfi",
      time: satTime,
    }),
    [daylight, satTime],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("https://api.rainviewer.com/public/weather-maps.json")
      .then((r) => r.json() as Promise<ApiResp>)
      .then((data) => {
        if (cancelled) return;
        // posledné ~4 snímky (cca 40 minút histórie)
        const cutoff = Date.now() / 1000 - 45 * 60;
        let past = data.radar.past.filter((f) => f.time >= cutoff);
        if (past.length < 4) past = data.radar.past.slice(-4);
        if (past.length > 4) past = past.slice(-4);
        setHost(data.host);
        setFrames(past);
        setIndex(past.length - 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const count = source === "shmu" ? shmuCount : frames.length;
    if (source === "shmu" && !historyReady) return; // čakáme na históriu
    if (!playing || count === 0) return;

    timerRef.current = window.setInterval(() => {
      if (source === "shmu") setShmuIndex((i) => (i + 1) % count);
      else setIndex((i) => (i + 1) % count);
    }, 600);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [playing, frames.length, shmuCount, source, historyReady]);

  const current = frames[index];
  const label = useMemo(() => {
    if (source === "shmu") {
      const last = shmuFrames[shmuFrames.length - 1];
      const f = nowcast ? last : shmuFrames[shmuIndex];
      if (!f) return "";
      const time = new Date(f.time).getTime() + (nowcast ? nowcast.minutes * 60_000 : 0);
      const hhmm = new Date(time).toLocaleTimeString("sk-SK", {
        hour: "2-digit",
        minute: "2-digit",
      });
      return nowcast ? `${t("map.timeline.forecast")} +${nowcast.minutes} min · ${hhmm}` : hhmm;
    }
    if (!current) return "";
    return new Date(current.time * 1000).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [current, source, shmuFrames, shmuIndex, nowcast, t]);

  const step = (dir: 1 | -1) => {
    setPlaying(false);
    if (source === "shmu") {
      const n = shmuCount;
      if (n) setShmuIndex((i) => (i + dir + n) % n);
    } else {
      const n = frames.length;
      if (n) setIndex((i) => (i + dir + n) % n);
    }
  };

  return (
    <div className="relative">
      <MapContainer
        center={SLOVAKIA_CENTER}
        zoom={7}
        maxZoom={12}
        scrollWheelZoom
        style={{ height: "70vh", minHeight: 500, width: "100%", borderRadius: 12 }}
      >
        <TileLayer
          attribution="&copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
          url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        />
        {clouds && (
          <WMSTileLayer
            key={`${satTime}-${daylight ? "vis" : "ir"}`}
            url="https://view.eumetsat.int/geoserver/wms"
            layers={wmsParams.layers}
            params={wmsParams as unknown as { layers: string }}
            format="image/png"
            transparent
            opacity={0.6}
            zIndex={350}
            className="sws-cloud-layer"
            attribution="&copy; EUMETSAT"
          />
        )}
        {source === "shmu" &&
          shmuFrames
            // najskôr len najnovší snímok – história sa dotiahne až potom,
            // aby prvé zobrazenie nečakalo na dekódovanie piatich snímkov
            .filter((_, i) => historyReady || i === shmuFrames.length - 1)
            .map((f) => {
              const i = shmuFrames.indexOf(f);
              return (
                <ImageOverlay
                  key={f.file}
                  url={`/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}`}
                  bounds={SHMU_IMG_BOUNDS}
                  opacity={i === shmuIndex ? 0.8 : 0}
                  zIndex={400 + i}
                />
              );
            })}

        {nowcast && (
          <ImageOverlay
            key="nowcast"
            url={`/api/public/radar/shmu/image?f=${encodeURIComponent(shmuFrames[shmuFrames.length - 1].file)}`}
            bounds={shiftBounds(SHMU_IMG_BOUNDS, nowcast)}
            opacity={0.6}
            zIndex={400 + shmuFrames.length}
          />
        )}

        {source === "rainviewer" && host && (
          <LayerGroup>
            {frames.map((f, i) => (
              <TileLayer
                key={f.path}
                url={`${host}${f.path}/256/{z}/{x}/{y}/${COLOR_SCHEME}/1_1.png`}
                opacity={i === index ? 0.75 : 0}
                zIndex={400 + i}
                keepBuffer={8}
                maxNativeZoom={RADAR_MAX_NATIVE_ZOOM}
                updateWhenIdle={false}
              />
            ))}
          </LayerGroup>
        )}
        <TileLayer
          url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          zIndex={650}
        />
        <MapFullscreen />
      </MapContainer>

      <div className="pointer-events-none absolute right-3 top-3 z-[500] flex flex-col gap-2">
        <div className="pointer-events-auto inline-flex overflow-hidden rounded-full border border-border bg-background/80 text-xs font-medium shadow-lg backdrop-blur">
          <button
            type="button"
            onClick={() => setSource("shmu")}
            className={`px-3 py-1.5 ${source === "shmu" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            SHMÚ
          </button>
          <button
            type="button"
            onClick={() => setSource("rainviewer")}
            className={`px-3 py-1.5 ${source === "rainviewer" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            RainViewer
          </button>
        </div>
        <button
          type="button"
          onClick={() => setClouds((c) => !c)}
          aria-pressed={clouds}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur ${
            clouds ? "bg-primary text-primary-foreground" : "bg-background/80 text-muted-foreground"
          }`}
        >
          <Cloud className="h-3.5 w-3.5" />
          {t("map.clouds")}
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[500] flex justify-center">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-2 shadow-lg backdrop-blur">
          <button
            type="button"
            aria-label={t("map.prev")}
            onClick={() => step(-1)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? t("map.pause") : t("map.play")}
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md bg-primary p-1.5 text-primary-foreground hover:bg-primary/90"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label={t("map.next")}
            onClick={() => step(1)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepForward className="h-4 w-4" />
          </button>
          <span
            className={`ml-2 min-w-[3.5rem] text-center text-xs font-medium tabular-nums ${nowcast ? "text-violet-400" : "text-foreground"}`}
            title={nowcast ? t("map.timeline.forecastNote") : undefined}
          >
            {label}
          </span>
        </div>
      </div>
      {source === "shmu" && offsets.length > 0 && (
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Posledné 4 kroky animácie (+15 až +60 min, fialový čas) sú{" "}
          {t("map.timeline.forecastNote").charAt(0).toLowerCase() +
            t("map.timeline.forecastNote").slice(1)}
        </p>
      )}
    </div>
  );
}
