/** Kontrola nameraných teplôt: osamelé skoky senzora a hodnoty nad úradným rekordom. */

/** Úradné rekordy Slovenska: Hurbanovo 20. 7. 2007 a Vígľaš-Pstruša 11. 2. 1929. */
export const OFFICIAL_MAX = 40.3;
export const OFFICIAL_MIN = -41;

/** Hodnota prekonáva úradný rekord, treba ju brať ako neoverenú. */
export function isUnverifiedTemp(temp: number | null | undefined): boolean {
  return temp != null && (temp > OFFICIAL_MAX || temp < OFFICIAL_MIN);
}

/** O koľko °C sa môže teplota vzduchu zmeniť medzi susednými minútami. */
const MAX_JUMP = 3;

/**
 * Vynechá jednorazové skoky: hodnotu, ktorá sa od merania pred ňou aj po nej na tej istej stanici
 * líši o viac ako 3 °C. Bez dvoch susedov sa skok posúdiť nedá, také hodnoty ostávajú.
 */
export function dropSpikes<T extends { ind_kli?: number; minuta?: string; t?: number | null }>(
  rows: T[],
): T[] {
  const byStation = new Map<number, T[]>();
  for (const r of rows) {
    if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
    const list = byStation.get(r.ind_kli);
    if (list) list.push(r);
    else byStation.set(r.ind_kli, [r]);
  }
  const bad = new Set<T>();
  for (const list of byStation.values()) {
    list.sort((a, b) => (a.minuta! < b.minuta! ? -1 : 1));
    for (let i = 1; i < list.length - 1; i++) {
      const [p, c, n] = [list[i - 1]!.t!, list[i]!.t!, list[i + 1]!.t!];
      if (Math.abs(c - p) > MAX_JUMP && Math.abs(c - n) > MAX_JUMP && (c - p) * (c - n) > 0)
        bad.add(list[i]!);
    }
  }
  return bad.size ? rows.filter((r) => !bad.has(r)) : rows;
}
