import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import KidsQuiz from "@/components/kids/KidsQuiz";
import { KIDS_TOPICS, getTopic } from "@/lib/kids-content";
import { getQuiz } from "@/lib/kids-quiz";

export const Route = createFileRoute("/deti/$tema/kviz")({
  loader: ({ params }) => {
    const topic = getTopic(params.tema);
    if (!topic) throw notFound();
    return { slug: topic.slug };
  },
  head: ({ params }) => {
    const topic = getTopic(params.tema);
    if (!topic) {
      return { meta: [{ title: "Kvíz nenájdený" }, { name: "robots", content: "noindex" }] };
    }
    const url = `https://swsko.sk/deti/${topic.slug}/kviz`;
    const title = `Kvíz: ${topic.title} pre deti — 10 otázok o bezpečnosti | SWS`;
    const description = `Desať otázok k téme ${topic.title} pre deti 7–10 rokov. Každá otázka má obrázok a vysvetlenie správnej odpovede.`;
    return {
      meta: [
        { property: "og:url", content: url },
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-foreground">Takú tému tu nemáme</h1>
      <Link to="/deti" className="mt-4 inline-block text-primary underline">
        Späť na Počasie pre deti
      </Link>
    </main>
  ),
  component: TopicQuizPage,
});

function TopicQuizPage() {
  const { slug } = Route.useLoaderData();
  const topic = getTopic(slug)!;
  const questions = getQuiz(slug);
  const idx = KIDS_TOPICS.findIndex((t) => t.slug === slug);
  const next = KIDS_TOPICS[(idx + 1) % KIDS_TOPICS.length];

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/deti/$tema"
          params={{ tema: slug }}
          className="text-sm font-semibold text-primary hover:underline"
        >
          ← Teória: {topic.title}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Kvíz — {topic.title}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          {questions.length} otázok. Po každej odpovedi sa dozvieš, prečo je správna.
        </p>

        <div className="mt-6">
          <KidsQuiz key={slug} questions={questions} title={`Kvíz — ${topic.title}`} />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/deti/kviz"
            className="rounded-xl border border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
          >
            Veľký kvíz zo všetkých tém
          </Link>
          <Link
            to="/deti/$tema/kviz"
            params={{ tema: next.slug }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Kvíz: {next.title} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
