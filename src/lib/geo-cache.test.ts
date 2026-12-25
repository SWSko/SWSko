import { afterEach, describe, expect, it, vi } from "vitest";
import { loadGeo } from "./geo-cache";

afterEach(() => vi.unstubAllGlobals());

describe("hranice okresov", () => {
  it("viac máp naraz stiahne súbor len raz", async () => {
    const f = vi.fn(async () => Response.json({ type: "FeatureCollection", features: [] }));
    vi.stubGlobal("fetch", f);
    const [a, b] = await Promise.all([loadGeo("/a.geojson"), loadGeo("/a.geojson")]);
    expect(a).toBe(b);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("po chybe skúsi znova", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(Response.json({ type: "FeatureCollection", features: [] }));
    vi.stubGlobal("fetch", f);
    await expect(loadGeo("/b.geojson")).rejects.toThrow();
    await expect(loadGeo("/b.geojson")).resolves.toBeTruthy();
  });
});
