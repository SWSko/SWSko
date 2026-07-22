import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CloudSun,
  Thermometer,
  Radar,
  Newspaper,
  BookOpen,
  UserRound,
  ArrowRight,
  MapPin,
  MessageSquare,
} from "lucide-react";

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

const SECTIONS = [
  {
    to: "/pocasie",
    label: "Aktuálne počasie",
    desc: "Mapa Slovenska s aktuálnou teplotou a stavom oblohy v hlavných mestách.",
    icon: Thermometer,
    tone: "text-primary",
  },
  {
    to: "/predpovede",
    label: "Predpovede",
    desc: "Aktuálne predpovede počasia od tímu Severe Weather Slovakia.",
    icon: CloudSun,
    tone: "text-primary",
  },
  {
    to: "/radar",
    label: "Radar",
    desc: "Radarový obraz zrážok a pohyb búrok nad Slovenskom.",
    icon: Radar,
    tone: "text-primary",
  },
  {
    to: "/hlasenia",
    label: "Hlásenia",
    desc: "Mapa okresov Slovenska s aktuálnymi hláseniami od komunity.",
    icon: MapPin,
    tone: "text-primary",
  },
  {
    to: "/aktuality",
    label: "Aktuality",
    desc: "Novinky, analýzy a situačné správy o počasí.",
    icon: Newspaper,
    tone: "text-primary-glow",
  },
  {
    to: "/encyklopedia",
    label: "SWSkopédia",
    desc: "Encyklopédia javov počasia a odbornej terminológie.",
    icon: BookOpen,
    tone: "text-primary",
  },
  {
    to: "/diskusia",
    label: "Diskusia",
    desc: "Komunitné témy o počasí, búrkach a predpovediach.",
    icon: MessageSquare,
    tone: "text-primary-glow",
  },
  {
    to: "/profil",
    label: "Profil",
    desc: "Tvoje hlásenia, komentáre a nastavenia účtu.",
    icon: UserRound,
    tone: "text-primary-glow",
  },
] as const;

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

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Sekcie
          </h2>
          <p className="hidden text-xs text-muted-foreground sm:block">
            Rýchly prístup ku všetkým častiam webu
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elegant"
            >
              <div
                className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent ${s.tone}`}
              >
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                {s.label}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
              <ArrowRight className="absolute right-5 top-5 h-4 w-4 -translate-x-1 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
