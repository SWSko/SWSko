import { Satellite } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { COUNTRIES, countryPath, type CountryCode } from "@/lib/countries";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";

const SatelliteMap = lazyRetry(() => import("@/components/SatelliteMap"));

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

export function SatellitePage({ country }: { country: CountryCode }) {
  usePageView("page", country === "SK" ? "druzica" : `${country.toLowerCase()}-druzica`);
  const name = COUNTRIES[country].name;
  return (
    <MapPageLayout
      title={`Družica — ${name}`}
      icon={Satellite}
      tone="radar"
      wide
      description={
        <>
          Najnovšie snímky Meteosat · dáta{" "}
          <a
            href="https://view.eumetsat.int"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            EUMETSAT
          </a>
        </>
      }
      details={
        <p>
          Snímky sú k dispozícii približne 10–20 minút po nasnímaní. Družica vidí vrch oblačnosti –
          kde naozaj prší, ukáže radar. © EUMETSAT.
        </p>
      }
    >
      <SatelliteMap country={country} />
    </MapPageLayout>
  );
}
