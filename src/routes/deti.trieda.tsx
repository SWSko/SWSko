import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { KIDS_TOPICS, getTopic } from "@/lib/kids-content";
import { ALL_KIDS_QUESTIONS, getQuiz, pickQuestions, QUIZ_LENGTHS } from "@/lib/kids-quiz";
import TopicArt from "@/components/kids/TopicArt";

export const Route = createFileRoute("/deti/trieda")({
  head: () => ({
    meta: [
      { title: "Kvíz o počasí pre celú triedu — na tabuľu a projektor | SWS" },
      {
        name: "description",
        content:
          "Veľké otázky o počasí na interaktívnu tabuľu alebo projektor. Súťaž tímov, odhalenie odpovede a vysvetlenie.",
      },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/deti/trieda" }],
  }),
  component: ClassQuizPage,
});

const LETTERS = ["A", "B", "C", "D"];
const TEAM_COLORS = ["#2f80ed", "#e5487d", "#14a37f", "#f2791c"];

function ClassQuizPage() {
  const [topicSlug, setTopicSlug] = useState<string>("all");
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [teams, setTeams] = useState([0, 0]);

  // pri všetkých témach náhodný výber; pevné prvé číslo, aby server a prehliadač ukázali to isté
  const [count, setCount] = useState(QUIZ_LENGTHS[0]);
  const [seed, setSeed] = useState(1);

  const questions = useMemo(
    () =>
      topicSlug === "all" ? pickQuestions(ALL_KIDS_QUESTIONS, count, seed) : getQuiz(topicSlug),
    [topicSlug, count, seed],
  );
  const q = questions[index];
  const topic = q?.topic ? getTopic(q.topic) : undefined;

  function chooseTopic(slug: string, n = count) {
    setTopicSlug(slug);
    setCount(n);
    setSeed(Date.now());
    setIndex(0);
    setRevealed(false);
  }
  function go(delta: number) {
    setIndex((i) => Math.min(questions.length - 1, Math.max(0, i + delta)));
    setRevealed(false);
  }
  function fullscreen() {
    const el = document.getElementById("trieda-tabula");
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link to="/deti" className="text-sm font-semibold text-primary hover:underline">
          ← Počasie pre deti
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold text-foreground sm:text-4xl">
          🧑‍🏫 Kvíz pre celú triedu
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          Otvorte na tabuli alebo projektore. Tímy sa poradia, vyberú odpoveď a potom odhalíte
          správne riešenie.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => chooseTopic("all")}
            aria-pressed={topicSlug === "all"}
            className={`rounded-full border-2 px-3 py-1.5 text-sm font-semibold ${topicSlug === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
          >
            Všetky témy
          </button>
          {KIDS_TOPICS.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => chooseTopic(t.slug)}
              aria-pressed={topicSlug === t.slug}
              className={`rounded-full border-2 px-3 py-1.5 text-sm font-semibold ${topicSlug === t.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
            >
              {t.emoji} {t.title}
            </button>
          ))}
        </div>

        {topicSlug === "all" ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">Počet otázok:</span>
            {QUIZ_LENGTHS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => chooseTopic("all", n)}
                aria-pressed={count === n}
                className={`rounded-full border-2 px-4 py-1.5 text-sm font-semibold transition ${
                  count === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        ) : null}

        <div
          id="trieda-tabula"
          className="kids-theme mt-5 flex flex-col rounded-3xl border-2 border-primary/20 bg-card p-5 shadow-sm sm:p-8 [&:fullscreen]:overflow-auto [&:fullscreen]:rounded-none [&:fullscreen]:p-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-lg font-bold text-muted-foreground">
              Otázka {index + 1} / {questions.length}
              {topic ? ` · ${topic.emoji} ${topic.title}` : ""}
            </span>
            <button
              type="button"
              onClick={fullscreen}
              className="inline-flex items-center gap-2 rounded-full border-2 border-border px-3 py-1.5 text-sm font-semibold hover:border-primary"
            >
              <Maximize className="h-4 w-4" /> Celá obrazovka
            </button>
          </div>

          {q ? (
            <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
              <div>
                <p className="kids-font text-3xl font-bold leading-tight text-foreground sm:text-5xl">
                  {q.q}
                </p>
                <div className="mt-6 grid gap-3">
                  {q.options.map((o, i) => {
                    const ok = revealed && i === q.correct;
                    const dim = revealed && i !== q.correct;
                    return (
                      <div
                        key={o}
                        className={`flex items-center gap-4 rounded-2xl border-4 px-5 py-4 text-2xl font-semibold sm:text-3xl ${
                          ok
                            ? "border-success bg-success/15"
                            : dim
                              ? "border-border opacity-40"
                              : "border-border bg-background"
                        }`}
                      >
                        <span className="kids-font flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
                          {LETTERS[i]}
                        </span>
                        {o}
                      </div>
                    );
                  })}
                </div>
                {revealed ? (
                  <p className="mt-5 rounded-2xl bg-success/10 p-4 text-xl text-foreground sm:text-2xl">
                    💡 {q.why}
                  </p>
                ) : null}
              </div>
              <div className="hidden overflow-hidden rounded-3xl lg:block">
                {q.image ? (
                  <img
                    src={q.image}
                    alt={q.imageAlt}
                    className="h-full max-h-80 w-full object-cover"
                  />
                ) : topic ? (
                  <TopicArt topic={topic} className="h-full min-h-60" emojiSize="text-9xl" />
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              className="rounded-full border-2 border-border px-5 py-3 text-lg font-bold disabled:opacity-40"
            >
              ← Späť
            </button>
            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex items-center gap-2 rounded-full bg-success px-6 py-3 text-lg font-bold text-white shadow"
              >
                <Eye className="h-5 w-5" /> Ukáž odpoveď
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => go(1)}
              disabled={index >= questions.length - 1}
              className="rounded-full bg-primary px-6 py-3 text-lg font-bold text-primary-foreground shadow disabled:opacity-40"
            >
              Ďalšia otázka →
            </button>
          </div>

          <div className="mt-6 border-t-2 border-border pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-lg font-bold">Body tímov:</span>
              {teams.map((score, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-full border-2 px-2 py-1"
                  style={{ borderColor: TEAM_COLORS[i] }}
                >
                  <span className="pl-2 font-bold" style={{ color: TEAM_COLORS[i] }}>
                    Tím {i + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Tím ${i + 1}: ubrať bod`}
                    onClick={() =>
                      setTeams((ts) => ts.map((v, j) => (j === i ? Math.max(0, v - 1) : v)))
                    }
                    className="rounded-full p-1 hover:bg-muted"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="kids-font w-8 text-center text-2xl font-bold">{score}</span>
                  <button
                    type="button"
                    aria-label={`Tím ${i + 1}: pridať bod`}
                    onClick={() => setTeams((ts) => ts.map((v, j) => (j === i ? v + 1 : v)))}
                    className="rounded-full p-1 hover:bg-muted"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {teams.length < 4 ? (
                <button
                  type="button"
                  onClick={() => setTeams((ts) => [...ts, 0])}
                  className="rounded-full border-2 border-dashed border-border px-3 py-1.5 text-sm font-semibold"
                >
                  + tím
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setTeams((ts) => ts.map(() => 0))}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground underline"
              >
                <RotateCcw className="h-3.5 w-3.5" /> vynulovať
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
