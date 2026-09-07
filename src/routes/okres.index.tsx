import { createFileRoute, Link } from "@tanstack/react-router";
import { OKRES_SLUGS } from "@/lib/okres-slug";

const TITLE = "Počasie podľa okresov Slovenska | SWS";
const DESC =
  "Vyber si okres a pozri si aktuálne teploty, blesky, nárazy vetra, hlásenia a predpoveď na tri dni.";

export const Route = createFileRoute("/okres/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/okres" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/okres" }],
  }),
  component: OkresIndex,
});

function OkresIndex() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">Počasie podľa okresov</h1>
      <p className="mt-1 text-sm text-muted-foreground">{DESC}</p>
      <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {OKRES_SLUGS.map((o) => (
          <li key={o.slug}>
            <Link
              to="/okres/$okres"
              params={{ okres: o.slug }}
              className="block truncate rounded-lg border border-border bg-card/60 px-3 py-2 text-sm hover:border-primary hover:text-primary"
            >
              {o.name}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
