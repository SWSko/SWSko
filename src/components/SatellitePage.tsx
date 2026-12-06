import { ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loader2, Satellite } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { COUNTRIES, countryPath, type CountryCode } from "@/lib/countries";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

const SatelliteMap = lazyRetry(() => import("@/components/SatelliteMap"));

const DESCRIPTION = (name: string) =>
  `Aktuálne družicové snímky Meteosat (EUMETSAT) – ${name} a okolie: farebný, infračervený a búrkový pohľad s animáciou za 2 hodiny.`;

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

function LoadingFallback() {
  return (
    <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-[2/1]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

export function SatellitePage({ country }: { country: CountryCode }) {
  usePageView("page", country === "SK" ? "druzica" : `${country.toLowerCase()}-druzica`);
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const name = COUNTRIES[country].name;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <Satellite className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Družica — {name}</h1>
          <p className="text-sm text-muted-foreground">
            Snímky Meteosat za posledné 2 hodiny · dáta{" "}
            <a
              href="https://view.eumetsat.int"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              EUMETSAT
            </a>
          </p>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <SatelliteMap country={country} />
        </Suspense>
      </ClientOnly>

      <p className="mt-4 text-xs text-muted-foreground">
        Snímky sú k dispozícii približne 10–20 minút po nasnímaní. Družica vidí vrch oblačnosti –
        kde naozaj prší, ukáže radar. © EUMETSAT.
      </p>

      <ShareButtons
        url={shareUrl}
        title={`Družica — ${name} — Severe Weather Slovakia`}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
