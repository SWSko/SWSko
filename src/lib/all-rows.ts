/** Databáza vráti najviac 1000 riadkov na jednu požiadavku, aj keď je v kóde vyšší `.limit()`. */
export const DB_PAGE = 1000;

/**
 * Načíta všetky riadky po stránkach. Dotaz musí mať jednoznačné poradie (`.order()`), inak by sa
 * riadky medzi stránkami mohli opakovať alebo vynechať. Zoraď ho od najnovších: keby ich bolo
 * viac ako `max`, vynechajú sa tie najstaršie.
 */
export async function allRows<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  max = 50_000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += DB_PAGE) {
    const { data, error } = await page(from, Math.min(from + DB_PAGE, max) - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < DB_PAGE) break;
  }
  return out;
}
