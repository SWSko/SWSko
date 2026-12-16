import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { fitMapBounds } from "@/lib/fit-map-bounds";

/** Retry fitting when layout becomes available, including after a tab switch. */
export default function PrecipMapBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    let frame: number | undefined;
    const fit = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = undefined;
        fitMapBounds(map, bounds);
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    fit();
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [data, map]);
  return null;
}
