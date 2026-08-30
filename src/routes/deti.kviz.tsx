import { createFileRoute, Link } from "@tanstack/react-router";
import KidsQuiz from "@/components/kids/KidsQuiz";
import { KIDS_TOPICS } from "@/lib/kids-content";
import { ALL_KIDS_QUESTIONS } from "@/lib/kids-quiz";

export const Route = createFileRoute("/deti/kviz")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/deti/kviz" },
      { title: "Veľký kvíz o počasí pre deti | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Kvíz o búrke, daždi, vetre, krúpach, snehu, horúčave a hmle pre deti 7–10 rokov. Otázky s vysvetlením správnej odpovede.",
      },
      { property: "og:title", content: "Veľký kvíz o počasí pre deti" },
      {
        property: "og:description",
        content: "Otázky zo všetkých tém s okamžitým vysvetlením. Vhodné na hodinu v škole.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/deti/kviz" }],
  }),
  component: BigQuizPage,
});

function BigQuizPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
          ← Počasie pre deti
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Veľký kvíz o počasí
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Otázky zo všetkých tém v náhodnom poradí. Po každej odpovedi sa dozvieš, prečo je správna.
        </p>
        <div className="mt-6">
          <KidsQuiz questions={ALL_KIDS_QUESTIONS} title="Veľký kvíz" randomize />
        </div>

        <h2 className="mt-10 text-xl font-bold text-foreground">Kvízy podľa tém</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {KIDS_TOPICS.map((t) => (
            <Link
              key={t.slug}
              to="/deti/$tema/kviz"
              params={{ tema: t.slug }}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:border-primary"
            >
              {t.title}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
