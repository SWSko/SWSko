import { createFileRoute, Link } from "@tanstack/react-router";
import { Bug, Facebook, Instagram, Mail, Landmark } from "lucide-react";

export const Route = createFileRoute("/kontakt")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/kontakt" },
      { title: "Kontakt — Severe Weather Slovakia" },
      { name: "description", content: "Kontaktné údaje na tím Severe Weather Slovakia." },
      { property: "og:title", content: "Kontakt — Severe Weather Slovakia" },
      { property: "og:description", content: "Ako nás môžete kontaktovať." },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/kontakt" }],
  }),
  component: KontaktPage,
});

function KontaktPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kontakt</h1>
      <p className="mt-3 text-muted-foreground">
        Sme komunitný projekt zameraný na počasie a extrémne javy na Slovensku.
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
        <h2 className="text-center text-xl font-bold">Kontaktné údaje</h2>
        <div className="mx-auto mt-3 h-px w-full max-w-md bg-border" />
        <ul className="mt-6 space-y-3">
          <li>
            <a
              href="https://www.facebook.com/severeweatherslovakia"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Facebook className="h-5 w-5 shrink-0 text-primary" />
              Severe Weather Slovakia o.z.
            </a>
          </li>
          <li>
            <a
              href="https://www.instagram.com/severe_weather_slovakia/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Instagram className="h-5 w-5 shrink-0 text-primary" />
              Severe_weather_slovakia
            </a>
          </li>
          <li>
            <a
              href="mailto:info@swsko.sk"
              className="flex items-center gap-4 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent/40"
            >
              <Mail className="h-5 w-5 shrink-0 text-primary" />
              info@swsko.sk
            </a>
          </li>
          <li className="flex items-center gap-4 rounded-xl border border-dashed border-border bg-background/40 px-4 py-3 text-sm text-muted-foreground">
            <Landmark className="h-5 w-5 shrink-0 text-primary" />
            Bankové spojenie: SK71 0900 0000 0051 6370 1963
          </li>
        </ul>
      </div>

      <Link
        to="/nahlasit-chybu"
        className="mt-8 flex items-center gap-4 rounded-2xl border border-border bg-card/60 p-5 transition-colors hover:bg-accent/40 sm:p-6"
      >
        <Bug className="h-6 w-6 shrink-0 text-primary" aria-hidden />
        <span>
          <span className="block font-semibold">Nahlásiť chybu na webe</span>
          <span className="block text-sm text-muted-foreground">
            Niečo nefunguje alebo zobrazuje zlé údaje? Daj nám vedieť cez krátky formulár.
          </span>
        </span>
      </Link>

      <div className="mt-8 rounded-2xl border border-dashed border-border bg-card/40 p-6 text-center sm:p-8">
        <p className="text-sm text-muted-foreground">
          Kontaktný formulár je momentálne pozastavený. Ak nás chcete
          kontaktovať, použite prosím e-mail alebo sociálne siete vyššie.
        </p>
      </div>
    </div>
  );
}
