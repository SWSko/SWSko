import { createFileRoute, Link } from "@tanstack/react-router";
import { CloudDrizzle, Mail } from "lucide-react";

export const Route = createFileRoute("/partneri")({
  head: () => ({
    // kým nemáme partnerov, stránka nie je v pätičke ani vo vyhľadávačoch
    meta: [
      { name: "robots", content: "noindex" },
      { property: "og:url", content: "https://swsko.sk/partneri" },
      { title: "Partneri — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Partneri a podporovatelia projektu Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Partneri — Severe Weather Slovakia" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/partneri" }],
  }),
  component: PartneriPage,
});

function PartneriPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Partneri</h1>

      <div className="mt-6 rounded-2xl border border-dashed border-border bg-card/60 p-6 text-center sm:mt-8 sm:p-10">
        <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <CloudDrizzle className="h-8 w-8" />
        </span>
        <h2 className="mt-4 text-xl font-bold">Zatiaľ je tu prázdno ako na radare v januári</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Toto miesto sme pripravili s veľkými očakávaniami. Vyleštili sme ho, vyvetrali a nastavili
          predpoveď na 100&nbsp;% pravdepodobnosť partnerov. A potom prišla tlaková výš. Nijaký
          partner, nijaké logo, len my, naše modely a jeden smutný mráčik, ktorý sa nevie rozpršať.
        </p>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Ak by ste chceli túto stránku zachrániť pred večným suchom a podporiť komunitu, ktorá vo
          dne v noci stráži oblohu nad Slovenskom, ozvite sa nám. Sľubujeme, že vaše logo tu bude
          svietiť jasnejšie ako blesk nad Tatrami.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a
            href="mailto:info@swsko.sk?subject=Partnerstvo%20SWS"
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
          >
            <Mail className="h-4 w-4" />
            Chcem byť partner
          </a>
          <Link
            to="/kontakt"
            className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Kontakt
          </Link>
        </div>
      </div>
    </div>
  );
}
