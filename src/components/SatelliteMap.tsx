import { logError } from "@/lib/log-error";
import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { GeoJSON, ImageOverlay, MapContainer, Pane } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Satellite } from "lucide-react";
import { Button } from "@/components/ui/button";
import MapTimeline from "@/components/MapTimeline";
import SatelliteLegend from "@/components/SatelliteLegend";
import SatelliteBasemap from "@/components/SatelliteBasemap";
import { outlineOf } from "@/lib/geo-outline";
import SatelliteImageExport from "@/components/SatelliteImageExport";
import { COUNTRIES } from "@/lib/countries";
import { FitArea, MapAreaToggle } from "@/components/MapArea";
import { mapAspectClass, useMapArea } from "@/lib/map-area";
import { useZoomView } from "@/lib/export-view";
import type { CountryCode } from "@/lib/countries";
import {
  SATELLITE_LAYERS,
  SATELLITE_REGIONS,
  SATELLITE_EUROPE,
  SATELLITE_EUROPE_VIEW,
  SATELLITE_REGION_VIEW,
  SATELLITE_REGION_WIDE,
  activeSource,
  latestTimeUrl,
  parseLatestTime,
  satelliteImageUrl,
  satelliteTimes,
  type SatelliteLayerId,
} from "@/lib/satellite";

type LatLngBox = [[number, number], [number, number]];

type FrameState = { time: number; url: string; ok: boolean | null };

/** Animovaná družicová snímka Meteosat nad zvolenou krajinou a okolím. */
export default function SatelliteMap({ country = "SK" }: { country?: CountryCode }) {
  const [savedArea, setArea] = useMapArea();
  // Európa je len na družici – nemení spoločný výrez ostatných máp
  const [europe, setEurope] = useState(false);
  const area = country === "SK" ? savedArea : "sk";
  const zoomView = useZoomView();
  const baseRegion = SATELLITE_REGIONS[country];
  // výrez okolia: širšia snímka aj širší pohľad (aj pre stiahnutý obrázok)
  const region = useMemo(
    () =>
      europe
        ? { ...baseRegion, bounds: SATELLITE_EUROPE, view: SATELLITE_EUROPE_VIEW }
        : area === "region"
          ? { ...baseRegion, bounds: SATELLITE_REGION_WIDE, view: SATELLITE_REGION_VIEW }
          : baseRegion,
    [area, baseRegion, europe],
  );
  const BOUNDS = useMemo<LatLngBox>(
    () => [
      [region.bounds.south, region.bounds.west],
      [region.bounds.north, region.bounds.east],
    ],
    [region],
  );
  const VIEW = useMemo<LatLngBox>(
    () => [
      [region.view.south, region.view.west],
      [region.view.north, region.view.east],
    ],
    [region],
  );
  const [layerId, setLayerId] = useState<SatelliteLayerId>("geocolour");
  const layer = SATELLITE_LAYERS.find((l) => l.id === layerId)!;
  const [tick, setTick] = useState(0);
  // denná alebo nočná verzia (mikrofyzika) podľa slnka nad stredom výrezu
  const source = useMemo(
    () =>
      activeSource(
        layer,
        (region.view.south + region.view.north) / 2,
        (region.view.west + region.view.east) / 2,
      ),
    // tick: prepočet pri pravidelnom obnovení (východ/západ slnka)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layer, region, tick],
  );
  const [frames, setFrames] = useState<FrameState[]>([]);
  const [index, setIndex] = useState(0);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

  useEffect(() => {
    let cancel = false;
    setGeo(null);
    fetch(region.districts)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        // len obrys krajiny – okresy by na družici zbytočne rušili
        if (!cancel) setGeo(outlineOf(d));
      })
      .catch(logError("SatelliteMap"));
    return () => {
      cancel = true;
    };
  }, [region.districts]);

  // nové snímky každých 5 minút
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 5 * 60_000);
    return () => window.clearInterval(t);
  }, []);

  // načítanie snímok vopred – chýbajúce (ešte nespracované) sa vynechajú
  useEffect(() => {
    let cancel = false;
    const load = (latest: number | null) => {
      if (cancel) return;
      const list: FrameState[] = satelliteTimes(source, undefined, Date.now(), latest).map(
        (time) => ({
          time,
          url: satelliteImageUrl(
            source,
            time,
            europe ? 2400 : area === "region" ? 2000 : 1400,
            region.bounds,
          ),
          ok: null,
        }),
      );
      setFrames(list);
      preload(list);
    };
    // čas najnovšej snímky zistíme priamo z EUMETSAT; pri chybe odhad podľa oneskorenia
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6000);
    fetch(latestTimeUrl(source.wms), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.text() : ""))
      .then((xml) => load(parseLatestTime(xml)))
      .catch(() => load(null))
      .finally(() => window.clearTimeout(timer));

    const preload = (list: FrameState[]) =>
      list.forEach((f, i) => {
        const img = new Image();
        img.onload = () => {
          if (cancel) return;
          // prázdny obrázok (výnimka WMS) býva veľmi malý
          const ok = img.naturalWidth > 10;
          setFrames((prev) => prev.map((p, j) => (j === i ? { ...p, ok } : p)));
        };
        img.onerror = () => {
          if (!cancel) setFrames((prev) => prev.map((p, j) => (j === i ? { ...p, ok: false } : p)));
        };
        img.src = f.url;
      });
    return () => {
      cancel = true;
      ctrl.abort();
    };
  }, [source, region, area, europe]);

  const ready = useMemo(() => frames.filter((f) => f.ok), [frames]);
  const pending = frames.some((f) => f.ok === null);
  const failed = !pending && ready.length === 0;

  // po načítaní skoč na najnovší snímok
  useEffect(() => {
    if (!pending) setIndex(Math.max(0, ready.length - 1));
  }, [pending, ready.length]);

  const active = ready[Math.min(index, ready.length - 1)];
  const label = active
    ? new Date(active.time).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "";

  const exportButton = (
    <SatelliteImageExport
      frame={active}
      bounds={region.bounds}
      view={zoomView ?? region.view}
      country={country}
      countryName={
        europe ? "Európa" : area === "region" ? "Slovensko a okolie" : COUNTRIES[country].name
      }
      layerLabel={layer.label}
      layerId={layerId}
      night={!!source.isNight}
      districts={geo}
    />
  );

  // mobil: produkt ako výber, legenda a stiahnutie obrázka pod mapou (CSS order); PC bez zmeny
  return (
    <div className="flex flex-col">
      <div className="order-1 mb-3 flex flex-wrap items-center gap-2">
        <select
          value={layerId}
          onChange={(e) => setLayerId(e.target.value as typeof layerId)}
          aria-label="Družicový produkt"
          className="min-h-9 flex-1 rounded-lg border border-border bg-card px-3 text-sm font-medium outline-none focus:border-primary sm:hidden"
        >
          {SATELLITE_LAYERS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        {SATELLITE_LAYERS.map((l) => (
          <Button
            key={l.id}
            size="sm"
            variant={l.id === layerId ? "default" : "outline"}
            aria-pressed={l.id === layerId}
            onClick={() => setLayerId(l.id)}
            className="hidden sm:inline-flex"
          >
            {l.label}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setTick((n) => n + 1)}
          className="ml-auto gap-1.5 text-muted-foreground"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} /> Obnoviť
        </Button>
      </div>
      <div className="order-6 mt-3 sm:order-2 sm:mt-0">
        <p className="mb-2 text-xs text-muted-foreground">{source.hint}</p>
        <SatelliteLegend layer={layerId} night={source.isNight} />
      </div>

      <div className="order-2 mb-2 flex flex-wrap items-center gap-2 text-xs sm:order-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium">
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          ) : (
            <Satellite className="h-3.5 w-3.5 text-primary" />
          )}
          {failed
            ? "Družicové snímky sú momentálne nedostupné"
            : `Meteosat${label ? ` · ${label}` : ""}`}
        </span>
        <div className="ml-auto hidden sm:block">{exportButton}</div>
      </div>

      <div className="order-3 sm:order-4">
        <MapAreaToggle
          area={area}
          onChange={(a) => {
            setEurope(false);
            if (country === "SK") setArea(a);
          }}
          extra={{ label: "Európa", active: europe, onSelect: () => setEurope(true) }}
          only={country === "SK" ? undefined : COUNTRIES[country].name}
        />
      </div>
      <div
        className={`order-4 relative w-full overflow-hidden rounded-xl border border-border bg-map-surface sm:order-5 ${europe ? "aspect-[4/3] sm:aspect-[16/10]" : mapAspectClass(area)}`}
      >
        <MapContainer
          center={[
            (region.view.south + region.view.north) / 2,
            (region.view.west + region.view.east) / 2,
          ]}
          zoom={7}
          minZoom={4}
          maxZoom={10}
          zoomSnap={0.25}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          attributionControl
          scrollWheelZoom={false}
        >
          <FitArea area={europe ? "sk" : area} bounds={VIEW} />
          {ready.map((f, i) => (
            <ImageOverlay
              key={f.url}
              url={f.url}
              bounds={BOUNDS}
              opacity={i === index ? 1 : 0}
              zIndex={300 + i}
              attribution='© <a href="https://view.eumetsat.int" target="_blank" rel="noopener noreferrer">EUMETSAT</a>'
            />
          ))}
          {/* jemne zvýraznená hranica krajiny; ostatné štáty a názvy kreslí SatelliteBasemap */}
          <Pane name="sat-districts" style={{ zIndex: 620, pointerEvents: "none" }}>
            {geo && (
              <GeoJSON
                key={country}
                data={geo}
                interactive={false}
                style={() => ({ color: "#ffffff", weight: 1.8, opacity: 0.85, fill: false })}
              />
            )}
          </Pane>
          <SatelliteBasemap hide={geo} />
          <MapFullscreen />
        </MapContainer>
      </div>

      <div className="order-5 sm:order-6">
        <MapTimeline
          frames={ready.map((f) => f.time)}
          index={Math.min(index, Math.max(0, ready.length - 1))}
          onIndex={setIndex}
          loading={pending}
          holdLastMs={1200}
        />
        <div className="mt-2 flex justify-end sm:hidden">{exportButton}</div>
      </div>
    </div>
  );
}
