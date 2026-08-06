import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, LayerGroup, CircleMarker, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Play, Pause, StepBack, StepForward, Zap } from "lucide-react";

// Fix default icon
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

type Frame = { path: string; time: number };
type ApiResp = {
  host: string;
  radar: { past: Frame[]; nowcast: Frame[] };
};

const SLOVAKIA_CENTER: [number, number] = [48.7, 19.7];
const COLOR_SCHEME = 2; // Universal Blue-Green-Red

// Blitzortung LZW-like decoder (community-known format for their public WS)
function blitzDecode(b: string): string {
  const e: Record<number, string> = {};
  const d = b.split("");
  let c = d[0];
  let f = c;
  const g: string[] = [c];
  let h = 256;
  for (let n = 1; n < d.length; n++) {
    const code = d[n].charCodeAt(0);
    const a = 256 > code ? d[n] : e[code] ? e[code] : f + c;
    g.push(a);
    c = a.charAt(0);
    e[h] = f + c;
    h++;
    f = a;
  }
  return g.join("");
}

type Strike = { id: number; lat: number; lon: number; time: number };

// Approximate bounding box for Slovakia + okolie
const BBOX = { minLat: 47.4, maxLat: 49.8, minLon: 16.5, maxLon: 22.8 };
const STRIKE_TTL_MS = 15 * 60 * 1000; // 15 min

export default function RadarMap() {
  const [host, setHost] = useState<string>("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timerRef = useRef<number | null>(null);
  const [showLightning, setShowLightning] = useState(true);
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const strikeIdRef = useRef(0);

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
    if (!playing || frames.length === 0) return;
    timerRef.current = window.setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, 600);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [playing, frames.length]);

  // Blitzortung WebSocket
  useEffect(() => {
    if (!showLightning) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }
    let closed = false;
    let reconnectTimer: number | null = null;
    const connect = () => {
      const server = 1 + Math.floor(Math.random() * 3);
      const ws = new WebSocket(`wss://ws${server}.blitzortung.org/`);
      wsRef.current = ws;
      ws.onopen = () => {
        try {
          ws.send(JSON.stringify({ a: 111 }));
        } catch { /* ignore */ }
      };
      ws.onmessage = (ev) => {
        try {
          const decoded = blitzDecode(typeof ev.data === "string" ? ev.data : "");
          const obj = JSON.parse(decoded) as { lat?: number; lon?: number; time?: number };
          if (typeof obj.lat !== "number" || typeof obj.lon !== "number") return;
          if (obj.lat < BBOX.minLat || obj.lat > BBOX.maxLat) return;
          if (obj.lon < BBOX.minLon || obj.lon > BBOX.maxLon) return;
          const t = obj.time ? Math.floor(obj.time / 1_000_000) : Date.now();
          const id = ++strikeIdRef.current;
          setStrikes((prev) => {
            const cutoff = Date.now() - STRIKE_TTL_MS;
            const next = [...prev, { id, lat: obj.lat!, lon: obj.lon!, time: t }].filter(
              (s) => s.time >= cutoff
            );
            return next.length > 500 ? next.slice(-500) : next;
          });
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        if (closed) return;
        reconnectTimer = window.setTimeout(connect, 3000);
      };
      ws.onerror = () => {
        try { ws.close(); } catch { /* ignore */ }
      };
    };
    connect();
    const cleanup = window.setInterval(() => {
      const cutoff = Date.now() - STRIKE_TTL_MS;
      setStrikes((prev) => prev.filter((s) => s.time >= cutoff));
    }, 30_000);
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.clearInterval(cleanup);
      if (wsRef.current) {
        try { wsRef.current.close(); } catch { /* ignore */ }
        wsRef.current = null;
      }
    };
  }, [showLightning]);

  const current = frames[index];
  const label = useMemo(() => {
    if (!current) return "";
    return new Date(current.time * 1000).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [current]);

  return (
    <div className="relative">
      <MapContainer
        center={SLOVAKIA_CENTER}
        zoom={7}
        scrollWheelZoom
        style={{ height: "70vh", minHeight: 500, width: "100%", borderRadius: 12 }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">Carto</a> &middot; <a href="https://openstreetmap.org">OSM</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {host && (
          <LayerGroup>
            {frames.map((f, i) => (
              <TileLayer
                key={f.path}
                url={`${host}${f.path}/256/{z}/{x}/{y}/${COLOR_SCHEME}/1_1.png`}
                opacity={i === index ? 0.75 : 0}
                zIndex={400 + i}
                keepBuffer={8}
                updateWhenIdle={false}
              />
            ))}
          </LayerGroup>
        )}
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png"
          zIndex={650}
        />
        {showLightning && (
          <LayerGroup>
            {strikes.map((s) => {
              const ageMin = (Date.now() - s.time) / 60000;
              const opacity = Math.max(0.25, 1 - ageMin / 15);
              return (
                <CircleMarker
                  key={s.id}
                  center={[s.lat, s.lon]}
                  radius={5}
                  pathOptions={{
                    color: "#fde047",
                    weight: 1.5,
                    fillColor: "#facc15",
                    fillOpacity: opacity,
                    opacity,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -4]} opacity={0.9}>
                    ⚡ {new Date(s.time).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </Tooltip>
                </CircleMarker>
              );
            })}
          </LayerGroup>
        )}
      </MapContainer>

      <div className="absolute right-3 top-3 z-[500]">
        <button
          type="button"
          onClick={() => setShowLightning((v) => !v)}
          className={`flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur transition ${
            showLightning
              ? "bg-yellow-400/90 text-black"
              : "bg-background/80 text-muted-foreground hover:text-foreground"
          }`}
          aria-pressed={showLightning}
        >
          <Zap className="h-3.5 w-3.5" />
          Blesky {showLightning ? `(${strikes.length})` : ""}
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[500] flex justify-center">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-2 shadow-lg backdrop-blur">
          <button
            type="button"
            aria-label="Predchádzajúci"
            onClick={() => {
              setPlaying(false);
              setIndex((i) => (i - 1 + frames.length) % frames.length);
            }}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pauza" : "Prehrať"}
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md bg-primary p-1.5 text-primary-foreground hover:bg-primary/90"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label="Ďalší"
            onClick={() => {
              setPlaying(false);
              setIndex((i) => (i + 1) % frames.length);
            }}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepForward className="h-4 w-4" />
          </button>
          <span className="ml-2 min-w-[3.5rem] text-center text-xs font-medium tabular-nums text-foreground">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}