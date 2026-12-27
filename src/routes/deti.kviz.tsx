import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import KidsQuiz from "@/components/kids/KidsQuiz";
import { KIDS_TOPICS } from "@/lib/kids-content";
import { ALL_KIDS_QUESTIONS, QUIZ_LENGTHS } from "@/lib/kids-quiz";
import { useT } from "@/i18n";

export const Route = createFileRoute("/deti/kviz")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/deti/kviz" },
      { title: "Veľký kvíz o počasí pre deti | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Kvíz o búrke, daždi, vetre, oblakoch, snehu, dúhe a meraní počasia pre deti 7–10 rokov. Otázky s vysvetlením správnej odpovede.",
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

const LENGTH_LABELS = ["kids.quizShort", "kids.quizMedium", "kids.quizAll"] as const;

function BigQuizPage() {
  const t = useT();
  const [count, setCount] = useState<number | null>(null);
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
          {count === null ? (
            <div className="rounded-3xl border-2 border-primary/20 bg-card p-5 text-center shadow-sm sm:p-6">
              <h2 className="text-2xl font-bold text-foreground">{t("kids.howMany")}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {QUIZ_LENGTHS.map((n, i) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className="rounded-2xl border-2 border-primary/30 bg-primary/10 px-4 py-4 transition hover:border-primary active:scale-[0.99]"
                  >
                    <span className="kids-font block text-4xl font-extrabold text-primary">
                      {n}
                    </span>
                    <span className="text-base font-semibold text-foreground">
                      {t(LENGTH_LABELS[i])}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <KidsQuiz
                key={count}
                questions={ALL_KIDS_QUESTIONS}
                title={t("kids.bigQuiz")}
                randomize
                limit={count}
                progressKey="big"
              />
              <button
                type="button"
                onClick={() => setCount(null)}
                className="mt-3 text-sm font-semibold text-primary hover:underline"
              >
                {t("kids.changeCount")}
              </button>
            </>
          )}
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
