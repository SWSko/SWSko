import { createFileRoute, Link } from "@tanstack/react-router";
import KidsQuiz from "@/components/kids/KidsQuiz";
import { KIDS_TOPICS } from "@/lib/kids-content";
import { ALL_KIDS_QUESTIONS } from "@/lib/kids-quiz";
import { useT } from "@/i18n";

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
  const t = useT();
  return (
    <div className="px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
          {t("kids.backToKids")}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {t("kids.bigQuizTitle")}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">{t("kids.bigQuizIntro")}</p>
        <div className="mt-6">
          <KidsQuiz
            questions={ALL_KIDS_QUESTIONS}
            title={t("kids.bigQuiz")}
            randomize
            progressKey="big"
          />
        </div>

        <h2 className="mt-6 text-xl font-bold text-foreground sm:mt-10">
          {t("kids.quizzesByTopic")}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {KIDS_TOPICS.map((topic) => (
            <Link
              key={topic.slug}
              to="/deti/$tema/kviz"
              params={{ tema: topic.slug }}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:border-primary"
            >
              {topic.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
