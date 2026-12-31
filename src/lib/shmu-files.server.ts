/**
 * Spoločný výber 1-minútových súborov SHMÚ (aws1min). Súbory vychádzajú
 * nepravidelne: niektorý obsahuje len pár staníc, ďalší dobieha zameškané
 * minúty. Čitatelia preto vždy spájajú niekoľko najnovších súborov a nikdy sa
 * nespoliehajú na jediný posledný súbor.
 */
const SHMU_PATH = "/meteorology/climate/now/data";
const SHMU_HOSTS = ["https://opendata.shmu.sk", "http://opendata.shmu.sk"];

export async function shmuFetch(path: string): Promise<Response | null> {
  for (const host of SHMU_HOSTS) {
    try {
      const res = await fetch(`${host}${SHMU_PATH}${path}`, {
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return res;
    } catch {
      // skúsime ďalší protokol
    }
  }
  return null;
}

export function skDayFolder(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
}

/** Súbory jedného dňa zoradené od najstaršieho (názov nesie čas). */
export async function listShmuFiles(folder: string): Promise<string[]> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return [];
  const html = await res.text();
  return [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)]
    .flatMap((match) => (match[1] ? [match[1]] : []))
    .sort();
}

/**
 * Cesty `count` najnovších súborov od najnovšieho. Dnešné súbory majú vždy
 * prednosť; včerajšie sa doberú iba vtedy, keď dnešných nie je dosť.
 */
export function pickNewestPaths(
  days: ReadonlyArray<{ folder: string; files: readonly string[] }>,
  count: number,
): string[] {
  const out: string[] = [];
  for (const { folder, files } of days) {
    for (let i = files.length - 1; i >= 0 && out.length < count; i--)
      out.push(`/${folder}/${files[i]}`);
    if (out.length >= count) break;
  }
  return out;
}

export async function recentShmuPaths(count: number): Promise<string[]> {
  const days: Array<{ folder: string; files: string[] }> = [];
  let have = 0;
  for (const folder of [...new Set([skDayFolder(0), skDayFolder(-1)])]) {
    if (have >= count) break;
    const files = await listShmuFiles(folder);
    days.push({ folder, files });
    have += files.length;
  }
  return pickNewestPaths(days, count);
}

/** Riadky zo všetkých zadaných súborov; chybný alebo nedostupný súbor sa preskočí. */
export async function loadShmuRows<T>(paths: readonly string[]): Promise<T[]> {
  const parts = await Promise.all(
    paths.map(async (path): Promise<T[]> => {
      const res = await shmuFetch(path);
      if (!res) return [];
      try {
        const payload = (await res.json()) as { data?: T[] };
        return Array.isArray(payload.data) ? payload.data : [];
      } catch {
        return [];
      }
    }),
  );
  return parts.flat();
}
