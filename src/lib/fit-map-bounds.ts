import type { LatLngBounds, Map } from "leaflet";

/** Hidden or not-yet-laid-out maps cannot produce a finite fit zoom. */
export function fitMapBounds(map: Map, bounds: LatLngBounds): boolean {
  if (!bounds.isValid()) return false;
  const coordinates = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()];
  if (!coordinates.every(Number.isFinite)) return false;
  if (bounds.getNorth() <= bounds.getSouth() || bounds.getEast() <= bounds.getWest()) return false;

  const container = map.getContainer();
  if (container.clientWidth <= 16 || container.clientHeight <= 16) return false;
  map.invalidateSize({ animate: false });
  const size = map.getSize();
  if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || size.x <= 16 || size.y <= 16)
    return false;

  map.fitBounds(bounds, { padding: [8, 8], animate: false });
  map.setMaxBounds(bounds.pad(0.08));
  return true;
}
