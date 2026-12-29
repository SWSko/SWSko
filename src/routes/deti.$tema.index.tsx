import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useT } from "@/i18n";
import { useEffect, useRef } from "react";
import { ArrowRight, Check, Home, Lightbulb, Printer, TreePine, X } from "lucide-react";
import { KIDS_TOPICS, getTopic } from "@/lib/kids-content";
import { markTopicRead, useKidsProgress } from "@/lib/kids-progress";
import { KidsPicture } from "@/components/kids/KidsArt";
import TopicArt from "@/components/kids/TopicArt";
import ReadAloud from "@/components/kids/ReadAloud";
import KidsWarningBanner from "@/components/kids/KidsWarningBanner";

export const Route = createFileRoute("/deti/$tema/")({
  loader: async ({ params }) => {
    // až pri otvorení témy, aby sa detský obsah nesťahoval na každej stránke
    const { getTopic } = await import("@/lib/kids-content");
    const topic = getTopic(params.tema);
    if (!topic) throw notFound();
    return { slug: topic.slug, title: topic.title, lead: topic.lead };
  },
  head: ({ loaderData: topic }) => {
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
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-foreground">{t("kids.topicNotFoundTitle")}</h1>
      <Link to="/deti" className="mt-4 inline-block text-primary underline">
        {t("kids.backToKidsLink")}
      </Link>
    </div>
  );
}

function RuleCards({ items, kind }: { items: string[]; kind: "yes" | "no" }) {
  if (items.length === 0) return null;
  const yes = kind === "yes";
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((t) => (
        <li
          key={t}
          className={`flex items-start gap-3 rounded-2xl border-2 p-3 text-base ${
            yes ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"
          }`}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${
              yes ? "bg-success" : "bg-destructive"
            }`}
            aria-label={yes ? "Áno" : "Nie"}
          >
            {yes ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </span>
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
  const idx = KIDS_TOPICS.findIndex((t) => t.slug === slug);
  const next = KIDS_TOPICS[(idx + 1) % KIDS_TOPICS.length];
  const color = topic.color ?? "#2f80ed";
  const endRef = useRef<HTMLElement>(null);
  const progress = useKidsProgress();
  const isRead = progress.read.includes(slug);

  // téma je prečítaná, keď dieťa doscrolluje ku kvízu
  useEffect(() => {
    const el = endRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        markTopicRead(slug);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [slug]);

  const readText = [
    topic.title + ".",
    topic.lead,
    ...topic.whatIsIt,
    ...(topic.gallery
      ? [topic.gallery.title, ...topic.gallery.items.map((g) => `${g.name}. ${g.text}`)]
      : []),
    "Ako to funguje.",
    ...topic.howItWorks.map((s, i) => `${i + 1}. ${s.step}. ${s.text}`),
    "Vedel si? " + topic.wow,
  ].join(" ");

  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
          {t("kids.backToKids")}
        </Link>

        <header
          className="mt-3 overflow-hidden rounded-3xl border-2 bg-card shadow-sm"
          style={{ borderColor: `${color}55` }}
        >
          <div className="relative">
            <TopicArt
              topic={topic}
              eager
              className="h-44 sm:h-72"
              emojiSize="text-8xl sm:text-9xl"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-4 pt-16 sm:p-6 sm:pt-24">
              <h1 className="flex items-center gap-2 text-4xl font-extrabold text-white drop-shadow sm:text-5xl">
                <span aria-hidden>{topic.emoji}</span> {topic.title}
              </h1>
              <p className="text-sm font-semibold text-white/90 sm:text-base">{topic.short}</p>
            </div>
            {isRead ? (
              <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-foreground shadow">
                ✓ prečítané
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="text-lg text-foreground sm:text-xl">{topic.lead}</p>
            <ReadAloud text={readText} className="shrink-0 self-start sm:self-center" />
          </div>
        </header>

        <div className="mt-5 empty:hidden">
          <KidsWarningBanner onlyTopic={slug} />
        </div>

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{t("kids.whatIsIt")}</h2>
          <div className="mt-3 grid gap-3">
            {topic.whatIsIt.map((p) => (
              <p key={p} className="text-lg leading-relaxed text-foreground">
                {p}
              </p>
            ))}
          </div>
        </section>

        {topic.gallery ? (
          <section className="mt-8">
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
              {topic.gallery.title}
            </h2>
            <ul
              className={`mt-4 grid grid-cols-2 gap-3 sm:gap-4 ${
                topic.gallery.items.length === 4 ? "lg:grid-cols-4" : "sm:grid-cols-3"
              }`}
            >
              {topic.gallery.items.map((g) => (
                <li
                  key={g.id}
                  className="overflow-hidden rounded-3xl border-2 bg-card shadow-sm"
                  style={{ borderColor: `${color}40` }}
                >
                  <KidsPicture id={g.id} label={g.name} className="block aspect-[4/3] w-full" />
                  <div className="p-3 sm:p-4">
                    <h3 className="text-lg font-bold leading-tight text-foreground">{g.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground sm:text-base">{g.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-8">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
            {topic.stepsTitle ?? t("kids.howItWorks")}
          </h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topic.howItWorks.map((s, i) => (
              <li
                key={s.step}
                className="relative rounded-3xl border-2 bg-card p-4 text-center shadow-sm"
                style={{ borderColor: `${color}40` }}
              >
                <span
                  className="kids-font absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-base font-bold text-white"
                  style={{ background: color }}
                >
                  {i + 1}
                </span>
                <span
                  className="mx-auto flex h-20 w-20 items-center justify-center rounded-full text-5xl"
                  style={{ background: `${color}1f` }}
                  aria-hidden
                >
                  {s.emoji}
                </span>
                <p className="kids-font mt-3 text-xl font-bold text-foreground">{s.step}</p>
                <p className="mt-1 text-base text-muted-foreground">{s.text}</p>
                {i < topic.howItWorks.length - 1 ? (
                  <span
                    className="absolute -right-4 top-1/2 z-10 hidden -translate-y-1/2 text-2xl lg:block"
                    style={{ color }}
                    aria-hidden
                  >
                    ➜
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        <section
          className="mt-8 rounded-3xl border-2 p-5"
          style={{ borderColor: `${color}66`, background: `${color}14` }}
        >
          <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <Lightbulb className="h-6 w-6" style={{ color }} /> {t("kids.didYouKnow")}
          </h2>
          <p className="mt-2 text-lg text-foreground">{topic.wow}</p>
        </section>

        <section id="pravidla" className="mt-8 grid scroll-mt-24 gap-6">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <TreePine className="h-6 w-6 text-success" /> {t("kids.whenOutside")}
            </h2>
            <div className="mt-3 grid gap-2">
              <RuleCards items={topic.outdoor.yes} kind="yes" />
              <RuleCards items={topic.outdoor.no} kind="no" />
            </div>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Home className="h-6 w-6 text-primary" /> {t("kids.whenHome")}
            </h2>
            <div className="mt-3 grid gap-2">
              <RuleCards items={topic.indoor.yes} kind="yes" />
              <RuleCards items={topic.indoor.no} kind="no" />
            </div>
          </div>
        </section>

        <section
          ref={endRef}
          className="mt-6 rounded-3xl p-5 sm:mt-10 sm:p-6 text-center text-white shadow-lg"
          style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}
        >
          <h2 className="text-3xl font-bold">{t("kids.testYourself")}</h2>
          <p className="mt-2 text-lg text-white/90">
            {t("kids.testYourselfDesc", { topic: topic.title })}
          </p>
          <Link
            to="/deti/$tema/kviz"
            params={{ tema: topic.slug }}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-lg font-bold text-foreground shadow transition hover:scale-105"
          >
            {t("kids.startQuiz")} <ArrowRight className="h-5 w-5" />
          </Link>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          {topic.moreLink && (
            <Link
              to={topic.moreLink.to}
              className="rounded-full border-2 border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
            >
              {topic.moreLink.label}
            </Link>
          )}
          <Link
            to="/deti/$tema/pracovny-list"
            params={{ tema: topic.slug }}
            className="inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-5 py-3 text-base font-semibold text-foreground transition hover:border-primary"
          >
            <Printer className="h-4 w-4" /> Pracovný list
          </Link>
          <Link
            to="/deti/$tema"
            params={{ tema: next.slug }}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {t("kids.nextTopic", { topic: next.title })} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
