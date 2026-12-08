import { useEffect, useState } from "react";
import L from "leaflet";
import { RADAR_REGION_BOUNDS, type RadarArea } from "@/lib/radar-image";

/** Výrez mapy: len Slovensko alebo Slovensko a okolie (spoločný pre všetky mapy). */
export type MapArea = RadarArea;

export const REGION_BOUNDS = RADAR_REGION_BOUNDS;
export const REGION_LATLNG_BOUNDS = L.latLngBounds(
  [REGION_BOUNDS.south, REGION_BOUNDS.west],
  [REGION_BOUNDS.north, REGION_BOUNDS.east],
);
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

