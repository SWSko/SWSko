import { logError } from "@/lib/log-error";
import { useEffect, useState } from "react";
import type { FeatureCollection } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import { RADAR_REGION_BOUNDS, type RadarArea } from "@/lib/radar-image";

/**
 * Výrez mapy: len Slovensko alebo Slovensko a okolie (spoločný pre všetky mapy).
 * Bez mapovej knižnice – tento súbor načítava aj server pri vykreslení úvodu.
 */
export type MapArea = RadarArea;

export const REGION_BOUNDS = RADAR_REGION_BOUNDS;
export const REGION_BBOX = {
  minLat: REGION_BOUNDS.south,
  maxLat: REGION_BOUNDS.north,
  minLon: REGION_BOUNDS.west,
  maxLon: REGION_BOUNDS.east,
};

export function inRegion(lat: number, lon: number): boolean {
  return (
    lat >= REGION_BOUNDS.south &&
    lat <= REGION_BOUNDS.north &&
    lon >= REGION_BOUNDS.west &&
    lon <= REGION_BOUNDS.east
  );
}

const AREA_KEY = "sws-map-area";
const OLD_RADAR_KEY = "sws-radar-area";
const listeners = new Set<(a: MapArea) => void>();

/** Zapamätaný výrez – rovnaký na všetkých mapách, prežije obnovenie stránky. */
export function useMapArea(): [MapArea, (a: MapArea) => void] {
  const [area, setAreaState] = useState<MapArea>("sk");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(AREA_KEY) ?? localStorage.getItem(OLD_RADAR_KEY);
      if (saved === "region") setAreaState("region");
    } catch {
      /* súkromný režim */
    }
    listeners.add(setAreaState);
    return () => {
      listeners.delete(setAreaState);
    };
  }, []);
  const setArea = (next: MapArea) => {
    try {
      localStorage.setItem(AREA_KEY, next);
    } catch {
      /* súkromný režim */
    }
    listeners.forEach((fn) => fn(next));
  };
  return [area, setArea];
}

/** Pomer strán rámika: Slovensko je široké, okolie vyššie; na mobile vyšší rámik. */
export function mapAspectClass(area: MapArea): string {
  return area === "region" ? "aspect-[4/3] sm:aspect-[2/1]" : "aspect-[16/10] sm:aspect-[2/1]";
}

/** Výrez okolia s rezervou – mapa ukazuje aj kúsok za ním; plátno plochy sa naň obmedzí. */
export const REGION_HEAT_FRAME = {
  south: REGION_BOUNDS.south - 0.75,
  north: REGION_BOUNDS.north + 0.75,
  west: REGION_BOUNDS.west - 3,
  east: REGION_BOUNDS.east + 3,
};

/** Ďalej od najbližšej stanice (km) farba vo výreze okolia zmizne – napr. pri výpadku krajiny. */
export const REGION_HEAT_MAX_KM = 180;

const HEAT_COUNTRIES = ["sk", "cz", "at", "pl", "hu"] as const;
let regionClip: Promise<FeatureCollection> | null = null;

/** Územie plochy vo výreze okolia: SR, CZ, AT, PL a HU (krajiny, odkiaľ máme merania). */
export function loadRegionHeatClip(): Promise<FeatureCollection> {
  regionClip ??= Promise.all(HEAT_COUNTRIES.map((c) => loadGeo(`/data/${c}-outline.geojson`)))
    .then((list) => ({
      type: "FeatureCollection" as const,
      features: list.flatMap((g) => g.features),
    }))
    .catch((e) => {
      regionClip = null;
      throw e;
    });
  return regionClip;
}

/** Územie plochy pre výrez okolia (načíta sa len keď treba). */
export function useRegionHeatClip(enabled: boolean): FeatureCollection | null {
  const [clip, setClip] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    if (!enabled || clip) return;
    let alive = true;
    loadRegionHeatClip()
      .then((c) => {
        if (alive) setClip(c);
      })
      .catch(logError("map-area"));
    return () => {
      alive = false;
    };
  }, [enabled, clip]);
  return enabled ? clip : null;
}
