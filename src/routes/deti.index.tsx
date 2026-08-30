import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import { KIDS_TOPICS, SAFETY_BASICS } from "@/lib/kids-content";
import { KIDS_IMAGES } from "@/lib/kids-images";

export const Route = createFileRoute("/deti/")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/deti" },
      { title: "Počasie pre deti — búrka, dážď, vietor a krúpy zrozumiteľne" },
      {
        name: "description",
        content:
          "Vzdelávacia sekcia pre deti 7–10 rokov: ako vzniká búrka, dážď, vietor, krúpy, sneh a hmla, čo robiť pre bezpečnosť a kvíz do školy.",
      },
      { property: "og:title", content: "Počasie pre deti — vysvetlenie, bezpečnosť a kvíz" },
      {
        property: "og:description",
        content:
          "Jednoducho vysvetlené javy počasia, pravidlá bezpečnosti a kvíz pre žiakov 7–10 rokov. Podklady pre učiteľky.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/deti" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "LearningResource",
          name: "Počasie pre deti",
          educationalLevel: "primárne vzdelávanie (7–10 rokov)",
          learningResourceType: "výučbový materiál",
          inLanguage: "sk-SK",
          url: "https://swsko.sk/deti",
          teaches: KIDS_TOPICS.map((t) => t.title).join(", "),
        }),
      },
    ],
  }),
  component: KidsHome,
});

function KidsHome() {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="rounded-3xl border border-border bg-card p-6 sm:p-10">
          <p className="inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-sm font-semibold text-primary">
            <Sparkles className="h-4 w-4" /> Pre deti 7–10 rokov
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Počasie pre deti
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Prečo blýska? Odkiaľ padá dážď? Čo robiť, keď fúka silný vietor? Tu to vysvetľujeme
            polopate — a na konci každej témy je kvíz.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/deti/$tema"
              params={{ tema: "burka" }}
              className="rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Začni témou Búrka
            </Link>
            <Link
              to="/deti/kviz"
              className="rounded-xl border border-border bg-background px-5 py-3 text-base font-semibold text-foreground transition hover:bg-accent/40"
            >
              Veľký kvíz
            </Link>
            <Link
              to="/deti/pre-ucitelky"
              className="rounded-xl border border-border bg-background px-5 py-3 text-base font-semibold text-foreground transition hover:bg-accent/40"
            >
              Pre učiteľky
            </Link>
          </div>
        </header>

        <h2 className="mt-10 text-2xl font-bold text-foreground">Vyber si tému</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {KIDS_TOPICS.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.slug}
                to="/deti/$tema"
                params={{ tema: t.slug }}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary hover:shadow-lg"
              >
                <img
                  src={KIDS_IMAGES[t.slug]}
                  alt={`Ilustrácia — ${t.title}`}
                  loading="lazy"
                  width={1024}
                  height={576}
                  className="h-40 w-full object-cover"
                />
                <div className="p-5">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-foreground group-hover:text-primary">
                    {t.title}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-primary/80">{t.short}</p>
                  <p className="mt-2 text-base text-muted-foreground">{t.lead}</p>
                </div>
              </Link>
            );
          })}
        </div>

        <section className="mt-10 rounded-2xl border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <ShieldCheck className="h-6 w-6 text-success" /> Päť pravidiel, ktoré platia vždy
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {SAFETY_BASICS.map((s) => (
              <li key={s} className="rounded-xl bg-muted/60 p-4 text-base text-foreground">
                {s}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            to="/deti/kviz"
            className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 transition hover:border-primary"
          >
            <HelpCircle className="h-8 w-8 text-primary" />
            <span>
              <span className="block text-lg font-bold text-foreground">Veľký kvíz</span>
              <span className="text-sm text-muted-foreground">Otázky zo všetkých tém dokopy</span>
            </span>
          </Link>
          <Link
            to="/deti/pre-ucitelky"
            className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 transition hover:border-primary"
          >
            <GraduationCap className="h-8 w-8 text-primary" />
            <span>
              <span className="block text-lg font-bold text-foreground">Pre učiteľky</span>
              <span className="text-sm text-muted-foreground">
                Ciele hodiny, otázky do diskusie, pokusy a tlač
              </span>
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
}
