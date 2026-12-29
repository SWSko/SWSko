import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import KidsQuiz from "@/components/kids/KidsQuiz";
import { useT } from "@/i18n";
import { KIDS_TOPICS, getTopic } from "@/lib/kids-content";
import { getQuiz } from "@/lib/kids-quiz";

export const Route = createFileRoute("/deti/$tema/kviz")({
  loader: async ({ params }) => {
    // až pri otvorení témy, aby sa detský obsah nesťahoval na každej stránke
    const [{ getTopic }, { getQuiz }] = await Promise.all([
      import("@/lib/kids-content"),
      import("@/lib/kids-quiz"),
    ]);
    const topic = getTopic(params.tema);
    if (!topic) throw notFound();
    return { slug: topic.slug, title: topic.title, count: getQuiz(topic.slug).length };
  },
  head: ({ loaderData: topic }) => {
    if (!topic) {
      return { meta: [{ title: "Kvíz nenájdený" }, { name: "robots", content: "noindex" }] };
    }
    const url = `https://swsko.sk/deti/${topic.slug}/kviz`;
    const n = topic.count;
    const title = `Kvíz: ${topic.title} pre deti — ${n} otázok o počasí a bezpečnosti | SWS`;
    const description = `${n} otázok k téme ${topic.title} pre deti 7–10 rokov. Pri každej otázke je vysvetlenie správnej odpovede.`;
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
  notFoundComponent: TopicQuizNotFound,
  component: TopicQuizPage,
});

function TopicQuizNotFound() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-foreground">{t("kids.topicNotFoundTitle")}</h1>
      <Link to="/deti" className="mt-4 inline-block text-primary underline">
        {t("kids.backToKidsLink")}
      </Link>
    </div>
  );
}

function TopicQuizPage() {
  const t = useT();
  const { slug } = Route.useLoaderData();
  const topic = getTopic(slug)!;
  const questions = getQuiz(slug);
  const idx = KIDS_TOPICS.findIndex((t) => t.slug === slug);
  const next = KIDS_TOPICS[(idx + 1) % KIDS_TOPICS.length];

  return (
    <div className="px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/deti/$tema"
          params={{ tema: slug }}
          className="text-sm font-semibold text-primary hover:underline"
        >
          {t("kids.theoryBack", { topic: topic.title })}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {t("kids.quizTitlePrefix", { topic: topic.title })}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          {t("kids.quizQuestionsCount", { count: questions.length })}
        </p>

        <div className="mt-6">
          <KidsQuiz
            key={slug}
            progressKey={slug}
            questions={questions}
            title={t("kids.quizTitlePrefix", { topic: topic.title })}
          />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/deti/kviz"
            className="rounded-xl border border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
          >
            {t("kids.bigQuizAllTopics")}
          </Link>
          <Link
            to="/deti/$tema/kviz"
            params={{ tema: next.slug }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {t("kids.nextTopicQuiz", { topic: next.title })} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
