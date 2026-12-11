import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { edgeCacheUrl, edgeCached, resetServerCacheForTests } from "./server-cache";

/** Zdieľaná cache dátového centra – prežije výmenu inštancie servera. */
function stubEdge() {
  const entries = new Map<string, string>();
  vi.stubGlobal("caches", {
    default: {
      match: async (url: string) => {
        const body = entries.get(url);
        return body === undefined ? undefined : new Response(body);
      },
      put: async (url: string, response: Response) => {
        entries.set(url, await response.text());
      },
    },
  });
  return entries;
}

describe("zdieľaná cache medzi inštanciami servera", () => {
  beforeEach(() => resetServerCacheForTests());
  afterEach(() => vi.unstubAllGlobals());

  it("prostredie bez Cache API (výnimka pri prístupe) – dáta sa načítajú zo zdroja", async () => {
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      get() {
        throw new Error("Cache API is not yet supported for dynamically-loaded workers.");
      },
    });
    try {
      const loader = vi.fn(async () => ({ t: 3 }));
      expect(await edgeCached("obs:SK", 60_000, loader)).toEqual({ t: 3 });
      expect(loader).toHaveBeenCalledTimes(1);
    } finally {
      delete (globalThis as { caches?: unknown }).caches;
    }
  });

  it("kľúč je platná URL", () => {
    const url = edgeCacheUrl("nowcast:SK:Poprad:123");
    expect(url).toBe("https://cache.swsko.sk/nowcast/SK/Poprad/123");
    expect(() => new URL(edgeCacheUrl("place-okres:CZ:Ústí nad Labem:"))).not.toThrow();
  });

  it("druhá inštancia dostane hodnotu bez volania zdroja", async () => {
    stubEdge();
    const loader = vi.fn(async () => ({ mm: 4 }));
    expect(await edgeCached("nowcast:SK:Poprad:1", 60_000, loader)).toEqual({ mm: 4 });

    resetServerCacheForTests(); // iná inštancia: prázdna pamäť
    const sources: string[] = [];
    const again = await edgeCached("nowcast:SK:Poprad:1", 60_000, loader, {
      onSource: (s) => sources.push(s),
    });
    expect(again).toEqual({ mm: 4 });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(sources).toEqual(["edge"]);
  });

  it("chyby ani prázdne výsledky sa nezdieľajú", async () => {
    const entries = stubEdge();
    await expect(
      edgeCached("a:1", 60_000, async () => {
        throw new Error("zdroj nedostupný");
      }),
    ).rejects.toThrow("zdroj nedostupný");
    await edgeCached("a:2", 60_000, async () => [] as number[]);
    await edgeCached("a:3", 60_000, async () => null);
    await edgeCached("a:4", 60_000, async () => ({ items: [] as string[] }), {
      shouldStore: (v) => v.items.length > 0,
    });
    expect(entries.size).toBe(0);
  });

  it("bez zdieľanej cache (vývoj) funguje ako pamäťová cache", async () => {
    const loader = vi.fn(async () => 7);
    expect(await edgeCached("b:1", 60_000, loader)).toBe(7);
    expect(await edgeCached("b:1", 60_000, loader)).toBe(7);
    expect(loader).toHaveBeenCalledTimes(1);
  });
});
