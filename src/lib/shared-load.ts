/**
 * Súbežné požiadavky na to isté čakajú na jedno načítanie. Hosting však prácu požiadavky
 * zastaví, keď návštevník odíde, a jej Promise sa už nikdy nedokončí (ani `finally`).
 * Kto naň čaká, by inak dostával chybu až do výmeny inštancie servera, preto si v tom prípade
 * dáta načíta sám.
 */
type Inflight<K, T> = {
  get(key: K): Promise<T> | undefined;
  set(key: K, value: Promise<T>): unknown;
  delete(key: K): boolean;
};

/** Po tomto čase čakania na cudzie načítanie ho považujeme za mŕtve. */
const MAX_WAIT_MS = 8_000;

const TIMED_OUT = Symbol("timeout");

/** Načítania, ktoré naozaj dobehli; pri zaniknutej požiadavke sa sem Promise nedostane. */
const finished = new WeakSet<object>();

export async function sharedLoad<K, T>(
  inflight: Inflight<K, T>,
  key: K,
  loader: () => Promise<T>,
  maxWaitMs = MAX_WAIT_MS,
): Promise<T> {
  for (let running = inflight.get(key); running; running = inflight.get(key)) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        running,
        new Promise<typeof TIMED_OUT>((resolve) => {
          timer = setTimeout(() => resolve(TIMED_OUT), maxWaitMs);
        }),
      ]);
      if (result !== TIMED_OUT) return result;
    } catch (error) {
      // skutočná chyba zdroja platí pre všetkých, inak požiadavka zanikla a skúsime to sami
      if (finished.has(running)) throw error;
    } finally {
      clearTimeout(timer);
    }
    if (inflight.get(key) === running) inflight.delete(key);
  }

  const mine: Promise<T> = Promise.resolve()
    .then(loader)
    .finally(() => {
      finished.add(mine);
      if (inflight.get(key) === mine) inflight.delete(key);
    });
  inflight.set(key, mine);
  return mine;
}
