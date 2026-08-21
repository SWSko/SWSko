/**
 * Malá LRU cache pre binárne dáta (napr. hotové PNG radaru) v pamäti servera.
 * Zdieľaná `cached()` cache serializuje hodnoty cez JSON, čo pre bajty nefunguje.
 */
type Entry = { value: Uint8Array; meta: Record<string, string>; expiresAt: number };

const MAX_ENTRIES = 24;
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<{ value: Uint8Array; meta: Record<string, string> }>>();

export async function cachedBinary(
  key: string,
  ttlMs: number,
  loader: () => Promise<{ value: Uint8Array; meta: Record<string, string> }>,
): Promise<{ value: Uint8Array; meta: Record<string, string> }> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    store.delete(key);
    store.set(key, hit);
    return { value: hit.value, meta: hit.meta };
  }
  if (hit) store.delete(key);

  const running = inflight.get(key);
  if (running) return running;

  const p = (async () => {
    try {
      const out = await loader();
      store.set(key, { value: out.value, meta: out.meta, expiresAt: Date.now() + ttlMs });
      while (store.size > MAX_ENTRIES) {
        const oldest = store.keys().next();
        if (oldest.done) break;
        store.delete(oldest.value);
      }
      return out;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export function hasBinary(key: string): boolean {
  const hit = store.get(key);
  return !!hit && hit.expiresAt > Date.now();
}
