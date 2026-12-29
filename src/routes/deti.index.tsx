import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import { KIDS_TOPICS, SAFETY_BASICS } from "@/lib/kids-content";
import { quizPassed, useKidsProgress } from "@/lib/kids-progress";
import TopicArt from "@/components/kids/TopicArt";
import KidsWeatherNow from "@/components/kids/KidsWeatherNow";
import KidsWarningBanner from "@/components/kids/KidsWarningBanner";
import KidsProgressCard from "@/components/kids/KidsProgressCard";
import { useT } from "@/i18n";

export const Route = createFileRoute("/deti/")({
  loader: async () => {
    // až pri otvorení sekcie, aby sa detský obsah nesťahoval na každej stránke
    const { KIDS_TOPICS } = await import("@/lib/kids-content");
    return { teaches: KIDS_TOPICS.map((t) => t.title).join(", ") };
  },
  head: ({ loaderData }) => ({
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
          teaches: loaderData?.teaches,
        }),
      },
    ],
  }),
  component: KidsHome,
});

function KidsHome() {
  const t = useT();
  const progress = useKidsProgress();
  return (
    <div className="px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-500 p-5 text-white shadow-lg sm:p-10">
          <span
            className="pointer-events-none absolute -right-4 -top-6 text-[7rem] opacity-30 sm:text-[11rem]"
            aria-hidden
          >
            🌦️
          </span>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold sm:text-sm">
            <Sparkles className="h-4 w-4" /> {t("kids.badge")}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">
            {t("kids.homeTitle")}
          </h1>
          <p className="mt-2 hidden max-w-2xl text-lg text-white/90 sm:block sm:text-xl">
            {t("kids.homeLead")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/deti/kviz"
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-blue-700 shadow transition hover:scale-105 sm:text-base"
            >
              <HelpCircle className="h-4 w-4" /> {t("kids.bigQuiz")}
            </Link>
            <Link
              to="/deti/pre-ucitelky"
              className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/30 sm:text-base"
            >
              <GraduationCap className="h-4 w-4" /> {t("kids.forTeachers")}
            </Link>
          </div>
        </header>

        <div className="mt-5">
          <KidsWarningBanner />
        </div>

        <h2 className="mt-6 text-2xl font-bold text-foreground sm:text-3xl">
          {t("kids.chooseTopic")}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {KIDS_TOPICS.map((topic) => {
            const read = progress.read.includes(topic.slug);
            const passed = quizPassed(progress.quiz[topic.slug]);
            return (
              <Link
                key={topic.slug}
                to="/deti/$tema"
                params={{ tema: topic.slug }}
                className="group relative overflow-hidden rounded-3xl border-2 bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
                style={{ borderColor: `${topic.color}55` }}
              >
                <TopicArt topic={topic} className="h-24 sm:h-36" emojiSize="text-5xl sm:text-6xl" />
                <div className="p-3 sm:p-4">
                  <h3 className="flex items-center gap-1.5 text-lg font-bold leading-tight text-foreground sm:text-xl">
                    <span aria-hidden>{topic.emoji}</span> {topic.title}
                  </h3>
                  <p
                    className="mt-0.5 text-xs font-semibold sm:text-sm"
                    style={{ color: topic.color }}
                  >
                    {topic.short}
                  </p>
                  <p className="mt-1 hidden text-sm text-muted-foreground sm:block">{topic.lead}</p>
                </div>
                {read || passed ? (
                  <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-foreground shadow">
                    {passed ? "★ hotovo" : "✓ prečítané"}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <KidsWeatherNow />
          <KidsProgressCard />
        </div>

        <section className="mt-6 rounded-3xl border-2 border-success/30 bg-card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <ShieldCheck className="h-6 w-6 text-success" /> {t("kids.fiveRules")}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {SAFETY_BASICS.map((s, i) => (
              <li
                key={s}
                className="flex items-start gap-3 rounded-2xl bg-success/10 p-4 text-base text-foreground"
              >
                <span className="kids-font flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-lg font-bold text-white">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Link
            to="/deti/kviz"
            className="flex items-center gap-3 rounded-3xl border-2 border-border bg-card p-5 transition hover:border-primary"
          >
            <span className="text-4xl" aria-hidden>
              ❓
            </span>
            <span>
              <span className="kids-font block text-lg font-bold text-foreground">
                {t("kids.bigQuiz")}
              </span>
              <span className="text-sm text-muted-foreground">{t("kids.bigQuizDesc")}</span>
            </span>
          </Link>
          <Link
            to="/deti/trieda"
            className="flex items-center gap-3 rounded-3xl border-2 border-border bg-card p-5 transition hover:border-primary"
          >
            <span className="text-4xl" aria-hidden>
              🧑‍🏫
            </span>
            <span>
              <span className="kids-font block text-lg font-bold text-foreground">
                Kvíz pre triedu
              </span>
              <span className="text-sm text-muted-foreground">
                Veľké otázky na tabuľu alebo projektor, súťaž tímov.
              </span>
            </span>
          </Link>
          <Link
            to="/deti/pre-ucitelky"
            className="flex items-center gap-3 rounded-3xl border-2 border-border bg-card p-5 transition hover:border-primary"
          >
            <span className="text-4xl" aria-hidden>
              📄
            </span>
            <span>
              <span className="kids-font block text-lg font-bold text-foreground">
                {t("kids.forTeachers")}
              </span>
              <span className="text-sm text-muted-foreground">{t("kids.forTeachersDesc")}</span>
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
