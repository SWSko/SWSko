import { logError } from "@/lib/log-error";
import { useEffect, useState } from "react";
import { GeoJSON, Pane, useMap } from "react-leaflet";
import type { FeatureCollection } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import { LatLngBounds, latLngBounds, type LatLngBoundsExpression } from "leaflet";
import { outlineOf } from "@/lib/geo-outline";

/** Mapa nepustí mimo výrezu s dátami – ani posunom, ani oddialením (aj na celej obrazovke). */
export function LockToBounds({
  bounds,
  loose = false,
  fitOnStart = false,
}: {
  bounds: LatLngBoundsExpression;
  /** na začiatku ukáže celý výrez (malá mapa na mobile), inak ostane počiatočné priblíženie */
  fitOnStart?: boolean;
  /** dovolí oddialiť, až kým sa do okna zmestí celý výrez (inak výrez vždy vypĺňa okno) */
  loose?: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    const fit = () => {
      map.setMaxBounds(bounds);
      const min = loose ? map.getBoundsZoom(bounds, false) - 0.25 : map.getBoundsZoom(bounds, true);
      map.setMinZoom(min);
      if (map.getZoom() < min) map.setZoom(min);
      map.panInsideBounds(bounds, { animate: false });
    };
    fit();
    if (fitOnStart)
      map.setView(
        (bounds instanceof LatLngBounds ? bounds : latLngBounds(bounds)).getCenter(),
        map.getMinZoom(),
        { animate: false },
      );
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
    };
  }, [map, bounds, loose, fitOnStart]);
  return null;
}

/** Presná hranica Slovenska (obrys z okresov – rovnaký ako na družici). */
export function useSkOutline() {
  const [g, setG] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    let cancel = false;
    loadGeo()
      .then((d) => !cancel && setG(outlineOf(d)))
      .catch(logError("LockToBounds"));
    return () => {
      cancel = true;
    };
  }, []);
  return g;
}

/** Zvýraznená hranica SK: tmavý lem + biela čiara, viditeľná nad svetlými aj tmavými vrstvami. */
export function SkBorder({ zIndex = 620 }: { zIndex?: number }) {
  const outline = useSkOutline();
  return (
    <Pane name="sk-border" style={{ zIndex, pointerEvents: "none" }}>
      {outline ? (
        <>
          <GeoJSON
            data={outline}
            interactive={false}
            style={() => ({ color: "#0b1020", weight: 4, opacity: 0.55, fill: false })}
          />
          <GeoJSON
            data={outline}
            interactive={false}
            style={() => ({ color: "#ffffff", weight: 2, opacity: 0.95, fill: false })}
          />
        </>
      ) : null}
    </Pane>
  );
}

/** Jemné hranice štátov (rovnaký štýl ako pri stiahnutom obrázku mapy v admine). */
export function CountryBorders({ zIndex = 620 }: { zIndex?: number }) {
  const [g, setG] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    let cancel = false;
    fetch("/data/europe-borders.geojson?v=2")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setG(d))
      .catch(logError("LockToBounds"));
    return () => {
      cancel = true;
    };
  }, []);
  return (
    <Pane name="country-borders" style={{ zIndex, pointerEvents: "none" }}>
      {g ? (
        <>
          <GeoJSON
            data={g}
            interactive={false}
            style={() => ({ color: "#0a0e18", weight: 2.4, opacity: 0.45, fill: false })}
          />
          <GeoJSON
            data={g}
            interactive={false}
            style={() => ({ color: "#ffffff", weight: 1, opacity: 0.8, fill: false })}
          />
        </>
      ) : null}
    </Pane>
  );
}
