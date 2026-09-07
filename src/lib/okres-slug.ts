import { DISTRICT_CENTERS } from "@/lib/district-centers";

/** Bezpečná adresa pre názov okresu (bez diakritiky a medzier). */
export function okresToSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Nájde názov okresu podľa adresy. */
export function slugToOkres(slug: string): string | undefined {
  const s = slug.toLowerCase();
  return DISTRICT_CENTERS.find((d) => okresToSlug(d.name) === s)?.name;
}

/** Všetky okresy s ich adresami – pre menu aj mapu stránok. */
export const OKRES_SLUGS = DISTRICT_CENTERS.map((d) => ({
  name: d.name,
  slug: okresToSlug(d.name),
}));
