/**
 * Zdieľaná cache v pamäti servera s TTL, stropom počtu kľúčov (LRU)
 * a stropom veľkosti hodnoty – šetrí volania na externé API bez rizika,
 * že pamäť porastie do nekonečna.
 */
type Entry<T> = { value: T; expiresAt: number };

const MAX_ENTRIES = 200;
const MAX_VALUE_BYTES = 2_000_000;

const store = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

function prune(now: number) {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next();
    if (oldest.done) break;
    store.delete(oldest.value);
  }
}

function isCacheable(value: unknown): boolean {
  try {
    const json = JSON.stringify(value);
    if (json === undefined) return false;
    return json.length <= MAX_VALUE_BYTES;
  } catch {
    return false;
  }
}

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    // LRU: čerstvo použitý kľúč presunieme na koniec
    store.delete(key);
    store.set(key, hit);
    return hit.value;
  }
  if (hit) store.delete(key);

  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;

  const p = (async () => {
    try {
      const value = await loader();
      if (isCacheable(value)) {
        store.set(key, { value, expiresAt: Date.now() + ttlMs });
        prune(Date.now());
      }
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

/** Odkiaľ prišla hodnota: pamäť tejto inštancie, zdieľaná cache alebo čerstvé načítanie. */
export type CacheSource = "memory" | "edge" | "fresh";

type EdgeOptions<T> = {
  /** Vráti false pre výsledok, ktorý sa nemá zdieľať (napr. zdroj nič neposlal). */
  shouldStore?: (value: T) => boolean;
  /** Na diagnostiku – napr. hlavička odpovede. */
  onSource?: (source: CacheSource) => void;
};

type EdgeStore = {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
};

const EDGE_ORIGIN = "https://cache.swsko.sk/";

/** Zdieľaná cache berie ako kľúč len URL, preto textový kľúč prevedieme na cestu. */
export function edgeCacheUrl(key: string): string {
  return (
    EDGE_ORIGIN +
    key
      .split(/[:/]+/)
      .filter(Boolean)
      .map((part) => encodeURIComponent(part))
      .join("/")
  );
}

/** Na produkcii zdieľaná cache dátového centra; pri vývoji nie je, ostáva len pamäť. */
function edgeStore(): EdgeStore | null {
  // niektoré prostredia hostingu Cache API nepodporujú a pri prístupe hodia výnimku
  // („Cache API is not yet supported…“) – vtedy pokračujeme len s pamäťou
  try {
    const storage = (globalThis as { caches?: { default?: EdgeStore } }).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}

async function readEdge<T>(key: string): Promise<Entry<T> | null> {
  const edge = edgeStore();
  if (!edge) return null;
  try {
    const res = await edge.match(edgeCacheUrl(key));
    if (!res || !res.ok) return null;
    const body = (await res.json()) as { v?: T; e?: number };
    if (typeof body.e !== "number" || body.e <= Date.now() || body.v === undefined) return null;
    return { value: body.v, expiresAt: body.e };
  } catch {
    return null;
  }
}

async function writeEdge(key: string, value: unknown, ttlMs: number): Promise<void> {
  const edge = edgeStore();
  if (!edge) return;
  try {
    const seconds = Math.max(1, Math.ceil(ttlMs / 1000));
    await edge.put(
      edgeCacheUrl(key),
      new Response(JSON.stringify({ v: value, e: Date.now() + ttlMs }), {
        headers: {
          "content-type": "application/json",
          "cache-control": `public, max-age=${seconds}`,
        },
      }),
    );
  } catch (error) {
    console.error("edge cache put failed", key, error);
  }
}

/**
 * Ako `cached()`, ale výsledok sa navyše uloží do zdieľanej cache, takže ho
 * dostanú aj ostatné inštancie servera a zdroj sa nevolá pri každej z nich.
 * Hodnota musí prežiť prevod cez JSON. Chyby (loader vyhodí výnimku) a prázdne
 * výsledky sa nezdieľajú nikdy.
 */
export async function edgeCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  options: EdgeOptions<T> = {},
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    store.delete(key);
    store.set(key, hit);
    options.onSource?.("memory");
    return hit.value;
  }
  if (hit) store.delete(key);

  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) {
    options.onSource?.("memory");
    return running;
  }

  const p = (async () => {
    try {
      const shared = await readEdge<T>(key);
      if (shared) {
        store.set(key, shared);
        prune(Date.now());
        options.onSource?.("edge");
        return shared.value;
      }
      const value = await loader();
      if (isCacheable(value)) {
        store.set(key, { value, expiresAt: Date.now() + ttlMs });
        prune(Date.now());
        if (!isEmptyValue(value) && (options.shouldStore?.(value) ?? true)) {
          await writeEdge(key, value, ttlMs);
        }
      }
      options.onSource?.("fresh");
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

/** Len pre testy: vyprázdni pamäť, akoby odpovedala iná inštancia servera. */
export function resetServerCacheForTests(): void {
  store.clear();
  inflight.clear();
}
