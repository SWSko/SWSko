import { createFileRoute, Link } from "@tanstack/react-router";
import { FlaskConical, MessageCircleQuestion, Printer, Target } from "lucide-react";
import { KIDS_TOPICS, SAFETY_BASICS } from "@/lib/kids-content";
import { useT } from "@/i18n";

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
  const t = useT();
  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8 print:py-0">
      <div className="mx-auto max-w-4xl">
        <div className="print:hidden">
          <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
            {t("kids.backToKids")}
          </Link>
        </div>

        <header className="mt-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {t("kids.teachersTitle")}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {t("kids.teachersIntro")}
          </p>
          <div className="mt-5 flex flex-wrap gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
            >
              <Printer className="h-4 w-4" /> {t("kids.printMaterials")}
            </button>
            <Link
              to="/deti/trieda"
              className="rounded-xl border border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
            >
              {t("kids.quizForDisplay")}
            </Link>
          </div>
        </header>

        <section className="mt-8 rounded-2xl border border-border bg-card p-5 print:border-0 print:p-0">
          <h2 className="text-xl font-bold text-foreground">{t("kids.howToLead")}</h2>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-base text-foreground">
            <li>{t("kids.leadStep1")}</li>
            <li>{t("kids.leadStep2")}</li>
            <li>{t("kids.leadStep3")}</li>
            <li>{t("kids.leadStep4")}</li>
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground">{t("kids.topicsOverview")}</h2>
          <div className="mt-4 grid gap-5">
            {KIDS_TOPICS.map((topic) => (
              <article
                key={topic.slug}
                className="rounded-2xl border border-border bg-card p-5 print:break-inside-avoid"
              >
                <h3 className="text-xl font-bold text-foreground">{topic.emoji} {topic.title}</h3>
                <p className="mt-1 text-base text-muted-foreground">{topic.lead}</p>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <Target className="h-4 w-4" /> {t("kids.goals")}
                </h4>
                <ul className="mt-1 list-disc pl-5 text-base text-foreground">
                  {topic.teacher.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <MessageCircleQuestion className="h-4 w-4" /> {t("kids.discussionQuestions")}
                </h4>
                <ul className="mt-1 list-disc pl-5 text-base text-foreground">
                  {topic.teacher.discussion.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>

                <h4 className="mt-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <FlaskConical className="h-4 w-4" /> {t("kids.experiment")}
                </h4>
                <p className="mt-1 text-base text-foreground">{topic.teacher.experiment}</p>

                <div className="mt-4 flex flex-wrap gap-4 print:hidden">
                  <Link
                    to="/deti/$tema"
                    params={{ tema: topic.slug }}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    {t("kids.openTopic", { topic: topic.title })} →
                  </Link>
                  <Link
                    to="/deti/$tema/pracovny-list"
                    params={{ tema: topic.slug }}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    📄 Pracovný list na tlač →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-border bg-card p-5 print:break-inside-avoid">
          <h2 className="text-xl font-bold text-foreground">{t("kids.rulesAlways")}</h2>
          <ul className="mt-3 list-disc pl-5 text-base text-foreground">
            {SAFETY_BASICS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          {t("kids.teachersFooter")}
        </p>
      </div>
    </div>
  );
}
