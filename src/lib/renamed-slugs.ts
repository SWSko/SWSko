/** Heslá SWSkopédie, ktoré mali v adrese len prvé písmeno (migrácia 0032). Staré odkazy musia fungovať. */
const RENAMED_ENTRIES: Record<string, string> = {
  d: "ako-vznika-downburst",
  h: "hmla-z-vyparovania",
  k: "kelvin-helmholtzova-oblacnost",
  o: "okluzny-front",
  p: "pileus",
  r: "rusenia-meteorologickych-radarov",
  t: "teplotna-inverzia",
};

export function renamedEntrySlug(slug: string): string | null {
  return Object.hasOwn(RENAMED_ENTRIES, slug) ? RENAMED_ENTRIES[slug]! : null;
}
