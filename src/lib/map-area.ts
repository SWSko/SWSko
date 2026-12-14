import { useEffect, useState } from "react";
import { RADAR_REGION_BOUNDS, type RadarArea } from "@/lib/radar-image";
import type { FeatureCollection } from "geojson";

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
  return lat >= REGION_BOUNDS.south && lat <= REGION_BOUNDS.north && lon >= REGION_BOUNDS.west && lon <= REGION_BOUNDS.east;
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
  west: REGION_BOUNDS.west - 1.5,
  east: REGION_BOUNDS.east + 1.5,
};

const HEAT_COUNTRIES = ["sk", "cz", "at", "pl", "hu"] as const;
let regionClipPromise: Promise<FeatureCollection> | null = null;

/**
 * Územie, cez ktoré sa vo výreze okolia kreslí plocha: celé Slovensko, Česko,
 * Rakúsko, Poľsko a Maďarsko (krajiny, odkiaľ máme merania staníc).
 */
export function loadRegionHeatClip(): Promise<FeatureCollection> {
  regionClipPromise ??= Promise.all(
    HEAT_COUNTRIES.map((c) =>
      fetch(`/data/${c}-outline.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
    ),
  )
    .then((list) => ({ type: "FeatureCollection" as const, features: list.flatMap((g) => g.features) }))
    .catch((e) => {
      regionClipPromise = null;
      throw e;
    });
  return regionClipPromise;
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
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [enabled, clip]);
  return enabled ? clip : null;
}
