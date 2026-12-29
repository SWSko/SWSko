import { COUNTRIES, countryPath, type CountryCode } from "@/lib/countries";

const DESCRIPTION = (name: string) =>
  `Aktuálne družicové snímky Meteosat (EUMETSAT) – ${name} a okolie: farebný, infračervený, mikrofyzika a búrky s animáciou.`;

/** Meta údaje stránky Družica pre danú krajinu. */
export function satellitePageHead(country: CountryCode) {
  const name = COUNTRIES[country].name;
  const url = `https://swsko.sk${countryPath(country, "/druzica")}`;
  const title = `Družica — ${name} | Severe Weather Slovakia`;
  return {
    meta: [
      { property: "og:url", content: url },
      { title },
      { name: "description", content: DESCRIPTION(name) },
      { property: "og:title", content: `Družica — ${name} — SWS` },
      { property: "og:description", content: DESCRIPTION(name) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
