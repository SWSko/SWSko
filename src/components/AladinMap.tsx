import { useEffect, useMemo, useRef, useState } from "react";
import { GeoJSON, ImageOverlay, MapContainer, Pane, TileLayer, useMap } from "react-leaflet";
import type { FeatureCollection } from "geojson";
import { outlineOf } from "@/lib/geo-outline";
import "leaflet/dist/leaflet.css";
import { Loader2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import MapFullscreen from "@/components/MapFullscreen";
import {
  ALADIN_LAYERS,
  aladinBase,
  aladinFrameUrl,
  nearestHour,
  validTime,
  type AladinManifest,
} from "@/lib/aladin";

const fmtValid = (d: Date) =>
  d.toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

function Legend({ manifest, layer }: { manifest: AladinManifest; layer: string }) {
  const spec = manifest.layers[layer];
  if (!spec) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground">
        {spec.label}
        {spec.unit ? ` (${spec.unit})` : ""}
      </span>
      {spec.legend.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          <span
            className="inline-block h-3 w-4 rounded-sm border border-white/15"
            style={{
              background: item.c.length === 9 ? `#${item.c.slice(1, 7)}` : item.c,
              opacity: item.c.length === 9 ? parseInt(item.c.slice(7), 16) / 255 + 0.15 : 1,
            }}
          />
          {item.t ?? (item.v <= -99 ? `< ${spec.legend[i + 1]?.v}` : `≥ ${item.v}`)}
        </span>
      ))}
    </div>
  );
}

/** Mapa nepustí mimo výrezu s dátami – ani posunom, ani oddialením (aj na celej obrazovke). */
function LockToData({ bounds }: { bounds: AladinManifest["bounds"] }) {
  const map = useMap();
  useEffect(() => {
    const fit = () => {
      map.setMaxBounds(bounds);
      const min = map.getBoundsZoom(bounds, true);
      map.setMinZoom(min);
      if (map.getZoom() < min) map.setZoom(min);
      map.panInsideBounds(bounds, { animate: false });
    };
    fit();
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
    };
  }, [map, bounds]);
  return null;
}

/** Presná hranica Slovenska (obrys z okresov – rovnaký ako na družici). */
function useSkOutline() {
  const [g, setG] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setG(outlineOf(d)))
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);
  return g;
}

export default function AladinMap() {
  const skOutline = useSkOutline();
  const base = useMemo(() => aladinBase(), []);
  const [manifest, setManifest] = useState<AladinManifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [layer, setLayer] = useState("radar");
  const [fh, setFh] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetch(`${base}/latest.json?t=${Math.floor(Date.now() / 60_000)}`)
      .then((r) =>
        r.ok ? (r.json() as Promise<AladinManifest>) : Promise.reject(new Error(String(r.status))),
      )
      .then((m) => {
        if (cancel) return;
        setManifest(m);
        // začni pri aktuálnej hodine
        const now = Math.round((Date.now() - new Date(m.run).getTime()) / 3_600_000);
        setFh(nearestHour(m.layers.radar?.hours ?? [], Math.max(1, now)));
      })
      .catch(() => !cancel && setFailed(true));
    return () => {
      cancel = true;
    };
  }, [base]);

  const hours = useMemo(() => manifest?.layers[layer]?.hours ?? [], [manifest, layer]);
  const active = hours.length ? nearestHour(hours, fh) : null;
  const idx = active == null ? -1 : hours.indexOf(active);

  const fhRef = useRef(fh);
  fhRef.current = fh;
  useEffect(() => {
    if (!playing || hours.length < 2) return;
    const t = window.setInterval(() => {
      const i = hours.indexOf(nearestHour(hours, fhRef.current));
      setFh(hours[(i + 1) % hours.length]);
    }, 700);
    return () => window.clearInterval(t);
  }, [playing, hours]);

  const runLabel = manifest
    ? new Date(manifest.run).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "";

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Vrstvy modelu">
        {ALADIN_LAYERS.filter((l) => !manifest || manifest.layers[l.id]).map((l) => (
          <Button
            key={l.id}
            size="sm"
            variant={l.id === layer ? "default" : "outline"}
            aria-pressed={l.id === layer}
            onClick={() => setLayer(l.id)}
          >
            {l.short}
          </Button>
        ))}
      </div>

      <div className="relative h-[62dvh] w-full overflow-hidden rounded-xl border border-border bg-map-surface sm:h-[70dvh]">
        <MapContainer
          center={[48.7, 19.5]}
          zoom={7}
          minZoom={6}
          maxZoom={11}
          zoomSnap={0.25}
          maxBoundsViscosity={1}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          scrollWheelZoom
        >
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri, HERE, Garmin, OpenStreetMap"
            maxNativeZoom={16}
          />
          {manifest
            ? hours.map((h) => (
                <ImageOverlay
                  key={`${layer}-${h}`}
                  url={aladinFrameUrl(base, manifest, layer, h)}
                  bounds={manifest.bounds}
                  opacity={h === active ? 0.85 : 0}
                  zIndex={h === active ? 450 : 400}
                  attribution='Model ALADIN © <a href="https://opendata.chmi.cz" target="_blank" rel="noopener noreferrer">ČHMÚ</a>'
                />
              ))
            : null}
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={16}
            zIndex={650}
          />
          <Pane name="sk-border" style={{ zIndex: 620, pointerEvents: "none" }}>
            {skOutline ? (
              <>
                {/* tmavý lem – hranica je vidieť aj nad svetlými vrstvami (sneh, oblačnosť) */}
                <GeoJSON
                  data={skOutline}
                  interactive={false}
                  style={() => ({ color: "#0b1020", weight: 4, opacity: 0.55, fill: false })}
                />
                <GeoJSON
                  data={skOutline}
                  interactive={false}
                  style={() => ({ color: "#ffffff", weight: 2, opacity: 0.95, fill: false })}
                />
              </>
            ) : null}
          </Pane>
          {manifest ? <LockToData bounds={manifest.bounds} /> : null}
          <MapFullscreen />
        </MapContainer>
        {!manifest ? (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-background/40 text-sm text-muted-foreground">
            {failed ? (
              "Mapy modelu sa pripravujú, skús to o chvíľu."
            ) : (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            )}
          </div>
        ) : null}
      </div>

      {manifest && active != null ? (
        <div className="mt-3 rounded-xl border border-border bg-card/60 p-2 sm:p-3">
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8 shrink-0"
              aria-label={playing ? "Pauza" : "Prehrať"}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <input
              type="range"
              min={0}
              max={hours.length - 1}
              value={idx}
              onChange={(e) => {
                setPlaying(false);
                setFh(hours[Number(e.target.value)]);
              }}
              className="w-full accent-[hsl(var(--primary))]"
              aria-label="Čas predpovede"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {fmtValid(validTime(manifest, active))}{" "}
              <span className="text-muted-foreground">· +{active} h</span>
            </span>
            <span className="text-muted-foreground">Beh modelu {runLabel}</span>
          </div>
        </div>
      ) : null}

      {manifest ? <Legend manifest={manifest} layer={layer} /> : null}
    </>
  );
}
