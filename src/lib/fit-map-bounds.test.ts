import { describe, expect, it, vi } from "vitest";
import type { LatLngBounds, Map } from "leaflet";
import { fitMapBounds } from "./fit-map-bounds";

function fixture(width = 375, height = 180) {
  const container = { clientWidth: width, clientHeight: height };
  const bounds = {
    isValid: () => true,
    getSouth: () => 47.7,
    getWest: () => 16.8,
    getNorth: () => 49.6,
    getEast: () => 22.6,
    pad: vi.fn().mockReturnValue("padded-bounds"),
  };
  const map = {
    getContainer: () => container,
    invalidateSize: vi.fn(),
    getSize: () => ({ x: container.clientWidth, y: container.clientHeight }),
    fitBounds: vi.fn(),
    setMaxBounds: vi.fn(),
  };
  const fit = () => fitMapBounds(map as unknown as Map, bounds as unknown as LatLngBounds);
  return { container, bounds, map, fit };
}

describe("precipitation map bounds", () => {
  it("does not fit a hidden map and retries successfully after it becomes visible", () => {
    const { container, map, fit } = fixture(0, 0);
    expect(fit()).toBe(false);
    expect(map.fitBounds).not.toHaveBeenCalled();
    container.clientWidth = 375;
    container.clientHeight = 180;
    expect(fit()).toBe(true);
    expect(map.invalidateSize).toHaveBeenCalledWith({ animate: false });
    expect(map.fitBounds).toHaveBeenCalledOnce();
  });

  it("does not fit a container smaller than the combined padding", () => {
    const { fit, map } = fixture(375, 16);
    expect(fit()).toBe(false);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });

  it("rejects empty geometry bounds", () => {
    const { bounds, map, fit } = fixture();
    bounds.isValid = () => false;
    expect(fit()).toBe(false);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });

  it("rejects nonfinite and degenerate bounds", () => {
    const { bounds, map, fit } = fixture();
    bounds.getNorth = () => NaN;
    expect(fit()).toBe(false);
    bounds.getNorth = bounds.getSouth;
    expect(fit()).toBe(false);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });

  it("fits valid country bounds without animation and retains the movement limit", () => {
    const { bounds, map, fit } = fixture();
    expect(fit()).toBe(true);
    expect(map.fitBounds).toHaveBeenCalledWith(bounds, { padding: [8, 8], animate: false });
    expect(bounds.pad).toHaveBeenCalledWith(0.08);
    expect(map.setMaxBounds).toHaveBeenCalledWith("padded-bounds");
  });
});
