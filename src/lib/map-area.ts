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


/** Plocha (heat mapa) vo výreze okolia: obdĺžnik výrezu, ďalej od staníc farba mizne. */
export const REGION_HEAT_FADE_KM = 80;

/**
 * Obdĺžnik výrezu „Slovensko a okolie“ s rezervou ako GeoJSON – orezanie plochy.
 * Mapa ukazuje aj kúsok za výrezom; okraj plochy potom tvorí postupné
 * vyblednutie ďalej od staníc, nie ostrá hrana.
 */
export function regionClip(): FeatureCollection {
  const m = 1.5;
  const r = {
    south: REGION_BOUNDS.south - m / 2,
    north: REGION_BOUNDS.north + m / 2,
    west: REGION_BOUNDS.west - m,
    east: REGION_BOUNDS.east + m,
  };
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [r.west, r.south],
              [r.east, r.south],
              [r.east, r.north],
              [r.west, r.north],
              [r.west, r.south],
            ],
          ],
        },
      },
    ],
  };
}
