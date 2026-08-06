import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import FlashNews from "@/components/FlashNews";
import TempExtremes from "@/components/TempExtremes";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Severe Weather Slovakia — počasie, výstrahy a radar" },
      {
        name: "description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      {
        property: "og:title",
        content: "Severe Weather Slovakia — počasie, výstrahy a radar",
      },
      {
        property: "og:description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { property: "og:url", content: "/" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-hero">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-4 py-24 text-center sm:px-6 sm:py-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Živé sledovanie počasia nad Slovenskom
          </span>
          <h1 className="max-w-4xl text-5xl font-extrabold leading-tight tracking-tight sm:text-7xl">
            Severe Weather{" "}
            <span className="text-gradient-primary">Slovakia</span>
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            Predpovede, radar a komunitné hlásenia — všetko na jednom
            mieste, rýchlo a prehľadne.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/predpovede"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
            >
              Zobraziť predpovede
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/radar"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card/60 px-5 py-2.5 text-sm font-semibold text-foreground backdrop-blur transition-colors hover:bg-accent"
            >
              Otvoriť radar
            </Link>
          </div>
        </div>
      </section>

      <FlashNews />
      <TempExtremes />
    </>
  );
}
