import { createFileRoute, Link } from "@tanstack/react-router";
import { FlaskConical, MessageCircleQuestion, Printer, Target } from "lucide-react";
import { KIDS_TOPICS, SAFETY_BASICS } from "@/lib/kids-content";

export const Route = createFileRoute("/deti/pre-ucitelky")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/deti/pre-ucitelky" },
      { title: "Počasie pre deti — podklady pre učiteľky | SWS" },
      {
        name: "description",
        content:
          "Ciele hodiny, otázky do diskusie, jednoduché pokusy a kvíz k témam počasia pre žiakov 7–10 rokov. Pripravené na vytlačenie.",
      },
      { property: "og:title", content: "Podklady pre učiteľky — počasie pre deti" },
      {
        property: "og:description",
        content: "Ciele, diskusia, pokusy a kvíz k témam búrka, dážď, vietor, krúpy a ďalším.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/deti/pre-ucitelky" }],
  }),
  component: TeachersPage,
});

function TeachersPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8 print:py-0">
      <div className="mx-auto max-w-4xl">
        <div className="print:hidden">
          <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
            ← Počasie pre deti
          </Link>
        </div>

        <header className="mt-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Podklady pre učiteľky
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Sekcia „Počasie pre deti“ je určená žiakom 1. stupňa (približne 7–10 rokov). Každá téma
            vystačí na 20–30 minút: vysvetlenie javu, pravidlá bezpečnosti vonku a doma a krátky
            kvíz. Obsah je zadarmo a môžete ho premietať aj vytlačiť.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
            >
              <Printer className="h-4 w-4" /> Vytlačiť podklady
            </button>
            <Link
              to="/deti/kviz"
              className="rounded-xl border border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
            >
              Kvíz na premietanie
            </Link>
          </div>
        </header>

        <section className="mt-8 rounded-2xl border border-border bg-card p-5 print:border-0 print:p-0">
          <h2 className="text-xl font-bold text-foreground">Ako hodinu viesť</h2>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-base text-foreground">
            <li>Otvorte tému a spoločne prečítajte časť „Čo to vlastne je“ (5 min).</li>
            <li>Prejdite krokmi vzniku javu — deti ich môžu zahrať alebo nakresliť (10 min).</li>
            <li>Vysvetlite pravidlá vonku a doma; nechajte deti pridať vlastné príklady (5 min).</li>
            <li>Spustite kvíz — každý žiak hlasuje rukou, potom sa ukáže správna odpoveď (5–10 min).</li>
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground">Prehľad tém</h2>
          <div className="mt-4 grid gap-5">
            {KIDS_TOPICS.map((t) => (
              <article
                key={t.slug}
                className="rounded-2xl border border-border bg-card p-5 print:break-inside-avoid"
              >
                <h3 className="text-xl font-bold text-foreground">{t.title}</h3>
                <p className="mt-1 text-base text-muted-foreground">{t.lead}</p>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <Target className="h-4 w-4" /> Ciele
                </h4>
                <ul className="mt-1 list-disc pl-5 text-base text-foreground">
                  {t.teacher.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <MessageCircleQuestion className="h-4 w-4" /> Otázky do diskusie
                </h4>
                <ul className="mt-1 list-disc pl-5 text-base text-foreground">
                  {t.teacher.discussion.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <FlaskConical className="h-4 w-4" /> Pokus
                </h4>
                <p className="mt-1 text-base text-foreground">{t.teacher.experiment}</p>

                <div className="mt-4 print:hidden">
                  <Link
                    to="/deti/$tema"
                    params={{ tema: t.slug }}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    Otvoriť tému {t.title} →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-border bg-card p-5 print:break-inside-avoid">
          <h2 className="text-xl font-bold text-foreground">Pravidlá, ktoré platia vždy</h2>
          <ul className="mt-3 list-disc pl-5 text-base text-foreground">
            {SAFETY_BASICS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          Materiál pripravila komunita Severe Weather Slovakia. Ak vám v podkladoch niečo chýba,
          napíšte nám na info@swsko.sk.
        </p>
      </div>
    </main>
  );
}
