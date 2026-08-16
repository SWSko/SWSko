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
