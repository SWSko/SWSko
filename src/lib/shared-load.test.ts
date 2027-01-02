import { afterEach, describe, expect, it, vi } from "vitest";
import { sharedLoad } from "./shared-load";

afterEach(() => vi.useRealTimers());

describe("spoločné načítanie", () => {
  it("súbežné požiadavky načítajú raz a potom sa odhlási", async () => {
    const inflight = new Map<string, Promise<number>>();
    const loader = vi.fn(async () => 7);
    expect(
      await Promise.all([sharedLoad(inflight, "a", loader), sharedLoad(inflight, "a", loader)]),
    ).toEqual([7, 7]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(inflight.size).toBe(0);
  });

  it("skutočnú chybu zdroja dostanú všetci a nenačítava sa znova", async () => {
    const inflight = new Map<string, Promise<number>>();
    const loader = vi.fn(async () => {
      throw new Error("zdroj");
    });
    const all = await Promise.allSettled([
      sharedLoad(inflight, "a", loader),
      sharedLoad(inflight, "a", loader),
    ]);
    expect(all.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(inflight.size).toBe(0);
  });

  it("načítanie zaniknutej požiadavky (hosting hlási chybu) nahradí jedno vlastné", async () => {
    const dead = Promise.reject(new Error("created by a request that has since ended"));
    dead.catch(() => {});
    const inflight = new Map<string, Promise<number>>([["a", dead]]);
    const loader = vi.fn(async () => 7);
    expect(
      await Promise.all([sharedLoad(inflight, "a", loader), sharedLoad(inflight, "a", loader)]),
    ).toEqual([7, 7]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("načítanie, ktoré sa nikdy nedokončí, po čase nahradí vlastné", async () => {
    vi.useFakeTimers();
    const inflight = new Map<string, Promise<number>>([["a", new Promise(() => {})]]);
    const result = sharedLoad(inflight, "a", async () => 7);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(await result).toBe(7);
  });
});
