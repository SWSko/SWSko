import { useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { Zap } from "lucide-react";
import CountryMapImageExport from "@/components/CountryMapImageExport";
import { DISTRICT_BASE_STYLE, featureContains, isNearFeatures } from "@/lib/geo-utils";
import { useT, translate } from "@/i18n";
import { useLightning, AT_LIGHTNING_BBOX } from "@/hooks/useLightning";

/** koľko km od hraníc Rakúska ešte výboj zobrazíme */
const NEAR_BORDER_KM = 15;
const STORM_THRESHOLD = 5;
const WINDOW_MS = 15 * 60 * 1000;

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.1));
  }, [data, map]);
  return null;
}

/** Živá mapa bleskových výbojov nad Rakúskom (Blitzortung). */
export default function AtLightningMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let cancel = false;
    fetch("/data/at-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const nearAustria = useCallback(
    (lat: number, lon: number): boolean =>
      !!geo && isNearFeatures(geo.features, lat, lon, NEAR_BORDER_KM),
    [geo],
  );

  const strikes = useLightning(!!geo, false, undefined, nearAustria, AT_LIGHTNING_BBOX);

  const now = Date.now();
  const fresh = useMemo(
    () => strikes.filter((s) => s.time >= now - WINDOW_MS),
    [strikes, now],
  );

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    if (!geo) return map;
    for (const s of fresh) {
      const f = geo.features.find((ft) => featureContains(ft, s.lon, s.lat));
      const name = (f?.properties as { name?: string } | undefined)?.name;
      if (!name) continue;
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return map;
  }, [fresh, geo]);

  const storms = useMemo(
    () => [...counts.entries()].filter(([, n]) => n >= STORM_THRESHOLD).sort((a, b) => b[1] - a[1]),
    [counts],
  );

  const styleFor = useCallback(
    (feature?: Feature) => {
      const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
      const n = counts.get(name) ?? 0;
      if (n >= STORM_THRESHOLD) {
        return { ...DISTRICT_BASE_STYLE, fillColor: "#a855f7", fillOpacity: 0.5, color: "#c084fc" };
      }
      if (n > 0) {
        return { ...DISTRICT_BASE_STYLE, fillColor: "#facc15", fillOpacity: 0.25 };
      }
      return { ...DISTRICT_BASE_STYLE };
    },
    [counts],
  );

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          <Zap className="h-3.5 w-3.5 text-yellow-400" />
          {t("map.lightning.strikesLast15", { count: fresh.length })}
        </span>
        {storms.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-500/10 px-3 py-1.5 font-medium text-purple-200">
            {t("map.lightning.storm")}: {storms.map(([name, n]) => `${name} (${n})`).join(", ")}
          </span>
        ) : null}
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[3/2]">
        <MapContainer
          center={[47.6, 13.35]}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl={false}
          attributionControl={false}
          scrollWheelZoom
          zoomSnap={0.25}
        >
          {geo ? (
            <>
              <FitToBounds data={geo} />
              <GeoJSON key={counts.size} data={geo} style={styleFor as never}>
                <Tooltip sticky>{t("map.lightning.districts.AT")}</Tooltip>
              </GeoJSON>
            </>
          ) : null}

          {fresh.map((s) => {
            const age = (now - s.time) / WINDOW_MS;
            return (
              <CircleMarker
                key={s.id}
                center={[s.lat, s.lon]}
                radius={age < 0.15 ? 6 : 4}
                pathOptions={{
                  color: age < 0.15 ? "#fde047" : "#facc15",
                  weight: 1,
                  fillColor: age < 0.15 ? "#fef08a" : "#eab308",
                  fillOpacity: Math.max(0.25, 1 - age),
                }}
              />
            );
          })}
        </MapContainer>
      </div>

      <div className="mt-3 flex justify-center">
        <CountryMapImageExport
          country="AT"
          kind="blesky"
          strikes={fresh.map((s) => ({ lat: s.lat, lon: s.lon, time: s.time }))}
          districts={storms}
          windowMinutes={15}
        />
      </div>

      {storms.length > 0 ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {storms.map(([name, n]) => (
            <li
              key={name}
              className="flex items-center justify-between rounded-lg border border-border bg-card/60 px-3 py-2 text-sm"
            >
              <span className="font-medium">{name}</span>
              <span className="text-muted-foreground">{t("map.lightning.strikesPer15Short", { count: n })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          {t("map.lightning.noneCurrently.AT")}
        </p>
      )}
    </>
  );
}
