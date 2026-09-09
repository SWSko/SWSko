import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useT } from "@/i18n";
import { ArrowRight, Check, Home, Lightbulb, TreePine, X } from "lucide-react";
import { KIDS_TOPICS, getTopic } from "@/lib/kids-content";
import { KIDS_IMAGES } from "@/lib/kids-images";

export const Route = createFileRoute("/deti/$tema/")({
  loader: ({ params }) => {
    const topic = getTopic(params.tema);
    if (!topic) throw notFound();
    return { slug: topic.slug };
  },
  head: ({ params }) => {
    const topic = getTopic(params.tema);
    if (!topic) {
      return {
        meta: [{ title: "Téma nenájdená" }, { name: "robots", content: "noindex" }],
      };
    }
    const url = `https://swsko.sk/deti/${topic.slug}`;
    const title = `${topic.title} pre deti — ako vzniká a čo robiť | SWS`;
    return {
      meta: [
        { property: "og:url", content: url },
        { title },
        { name: "description", content: topic.lead },
        { property: "og:title", content: title },
        { property: "og:description", content: topic.lead },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "LearningResource",
            name: `${topic.title} — počasie pre deti`,
            educationalLevel: "primárne vzdelávanie (7–10 rokov)",
            learningResourceType: "výučbový materiál",
            inLanguage: "sk-SK",
            url,
            teaches: topic.title,
          }),
        },
      ],
    };
  },
  notFoundComponent: TopicNotFound,
  component: TopicPage,
});

function TopicNotFound() {
  const t = useT();
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-foreground">{t("kids.topicNotFoundTitle")}</h1>
      <Link to="/deti" className="mt-4 inline-block text-primary underline">
        {t("kids.backToKidsLink")}
      </Link>
    </main>
  );
}

function RuleList({ items, kind }: { items: string[]; kind: "yes" | "no" }) {
  if (items.length === 0) return null;
  const yes = kind === "yes";
  return (
    <ul className="grid gap-2">
      {items.map((t) => (
        <li
          key={t}
          className={`flex items-start gap-3 rounded-xl border p-3 text-base ${
            yes ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"
          }`}
        >
          {yes ? (
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          ) : (
            <X className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          )}
          <span className="text-foreground">{t}</span>
        </li>
      ))}
    </ul>
  );
}

function TopicPage() {
  const t = useT();
  const { slug } = Route.useLoaderData();
  const topic = getTopic(slug)!;
  const Icon = topic.icon;
  const idx = KIDS_TOPICS.findIndex((t) => t.slug === slug);
  const next = KIDS_TOPICS[(idx + 1) % KIDS_TOPICS.length];

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
          {t("kids.backToKids")}
        </Link>

        <img
          src={KIDS_IMAGES[topic.slug]}
          alt={t("kids.illustrationAlt", { title: topic.title })}
          width={1024}
          height={576}
          className="mt-4 h-52 w-full rounded-3xl object-cover sm:h-72"
        />

        <header className="mt-4 rounded-3xl border border-border bg-card p-6 sm:p-8">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Icon className="h-8 w-8" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {topic.title}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground sm:text-xl">{topic.lead}</p>
        </header>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground">{t("kids.whatIsIt")}</h2>
          <div className="mt-3 grid gap-3">
            {topic.whatIsIt.map((p) => (
              <p key={p} className="text-lg leading-relaxed text-foreground">
                {p}
              </p>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground">{t("kids.howItWorks")}</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {topic.howItWorks.map((s, i) => (
              <li key={s.step} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span className="text-lg font-bold text-foreground">{s.step}</span>
                </div>
                <p className="mt-2 text-base text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8 rounded-2xl border border-primary/40 bg-primary/10 p-5">
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <Lightbulb className="h-6 w-6 text-primary" /> {t("kids.didYouKnow")}
          </h2>
          <p className="mt-2 text-lg text-foreground">{topic.wow}</p>
        </section>

        <section className="mt-8 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <TreePine className="h-6 w-6 text-primary" /> {t("kids.whenOutside")}
            </h2>
            <div className="mt-3 grid gap-3">
              <RuleList items={topic.outdoor.yes} kind="yes" />
              <RuleList items={topic.outdoor.no} kind="no" />
            </div>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Home className="h-6 w-6 text-primary" /> {t("kids.whenHome")}
            </h2>
            <div className="mt-3 grid gap-3">
              <RuleList items={topic.indoor.yes} kind="yes" />
              <RuleList items={topic.indoor.no} kind="no" />
            </div>
          </div>
        </section>

        <section className="mt-10 rounded-3xl border border-primary/40 bg-primary/10 p-6 text-center">
          <h2 className="text-2xl font-bold text-foreground">{t("kids.testYourself")}</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            {t("kids.testYourselfDesc", { topic: topic.title })}
          </p>
          <Link
            to="/deti/$tema/kviz"
            params={{ tema: topic.slug }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-lg font-bold text-primary-foreground transition hover:opacity-90"
          >
            {t("kids.startQuiz")} <ArrowRight className="h-5 w-5" />
          </Link>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          {topic.moreLink && (
            <Link
              to={topic.moreLink.to}
              className="rounded-xl border border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
            >
              {topic.moreLink.label}
            </Link>
          )}
          <Link
            to="/deti/$tema"
            params={{ tema: next.slug }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {t("kids.nextTopic", { topic: next.title })} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
