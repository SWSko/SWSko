import { Satellite } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { COUNTRIES, type CountryCode } from "@/lib/countries";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";

const SatelliteMap = lazyRetry(() => import("@/components/SatelliteMap"));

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
