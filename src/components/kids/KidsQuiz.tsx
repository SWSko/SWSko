import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuizQuestion } from "@/lib/kids-quiz";
import { getTopic } from "@/lib/kids-content";
import { saveQuizResult } from "@/lib/kids-progress";
import TopicArt from "@/components/kids/TopicArt";
import ReadAloud from "@/components/kids/ReadAloud";
import KidsDiploma from "@/components/kids/KidsDiploma";
import { useT } from "@/i18n";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LETTERS = ["A", "B", "C", "D"];
const SOUND_KEY = "sws-kids-sound";
const CONFETTI_COLORS = ["#e5487d", "#f2791c", "#e0a800", "#14a37f", "#2f80ed", "#7b4fd6"];

/** Krátky tón cez Web Audio – bez zvukových súborov. */
function playTone(ok: boolean) {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const notes = ok ? [660, 880] : [220, 180];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = ok ? "triangle" : "sine";
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.13;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.25);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch {
    /* bez zvuku */
  }
}

function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        dx: `${Math.round((Math.random() - 0.5) * 420)}px`,
        dy: `${Math.round(-80 - Math.random() * 220)}px`,
        rot: `${Math.round(Math.random() * 720 - 360)}deg`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: `${Math.round(Math.random() * 120)}ms`,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst],
  );
  if (!burst) return null;
  return (
    <div key={burst} className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="kids-confetti"
          style={
            {
              background: p.color,
              animationDelay: p.delay,
              "--dx": p.dx,
              "--dy": p.dy,
              "--rot": p.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

export default function KidsQuiz({
  questions,
  title,
  randomize = false,
  limit,
  progressKey,
}: {
  questions: QuizQuestion[];
  title?: string;
  randomize?: boolean;
  /** koľko náhodných otázok (len s randomize) */
  limit?: number;
  /** kam uložiť výsledok: slug témy alebo „big“ (veľký kvíz) */
  progressKey?: string;
}) {
  const t = useT();
  const quizTitle = title ?? t("kids.quizDefaultTitle");
  const [round, setRound] = useState(0);
  const list = useMemo(
    () => (randomize ? shuffle(questions).slice(0, limit) : questions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, randomize, limit, round],
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [burst, setBurst] = useState(0);
  const [sound, setSound] = useState(true);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      setSound(localStorage.getItem(SOUND_KEY) !== "off");
    } catch {
      /* súkromný režim */
    }
  }, []);

  const current = list[index];
  const topic = current?.topic ? getTopic(current.topic) : undefined;

  function toggleSound() {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      /* súkromný režim */
    }
  }

  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    const ok = i === current.correct;
    if (ok) {
      setScore((s) => s + 1);
      setBurst((b) => b + 1);
    }
    if (sound) playTone(ok);
    setTimeout(() => nextRef.current?.focus(), 50);
  }

  function next() {
    if (index + 1 >= list.length) {
      setDone(true);
      if (progressKey) saveQuizResult(progressKey, score, list.length);
      return;
    }
    setIndex((i) => i + 1);
    setPicked(null);
  }

  function restart() {
    setRound((r) => r + 1);
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  }

  if (done) {
    const pct = Math.round((score / list.length) * 100);
    const message =
      pct === 100 ? t("kids.perfectMsg") : pct >= 60 ? t("kids.goodMsg") : t("kids.tryAgainMsg");
    return (
      <div className="relative rounded-3xl border-2 border-primary/20 bg-card p-6 text-center shadow-sm">
        <Confetti burst={pct >= 60 ? 1 : 0} />
        <p className="text-5xl" aria-hidden>
          {pct === 100 ? "🏆" : pct >= 60 ? "🌟" : "💪"}
        </p>
        <p className="mt-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t("kids.result")}
        </p>
        <p className="kids-font mt-1 text-5xl font-extrabold text-foreground">
          {score} / {list.length}
        </p>
        <p className="mt-2 text-lg text-muted-foreground">{message}</p>
        <Button onClick={restart} className="mt-5" size="lg">
          <RotateCcw className="mr-2 h-4 w-4" /> {t("kids.tryAgain")}
        </Button>
        {progressKey === "big" && pct >= 60 ? (
          <KidsDiploma
            line={`zvládol/zvládla veľký kvíz o počasí na ${score} z ${list.length} bodov`}
          />
        ) : null}
      </div>
    );
  }

  const readText = `${current.q} ${current.options.map((o, i) => `${LETTERS[i]}: ${o}.`).join(" ")}`;

  return (
    <div className="relative rounded-3xl border-2 border-primary/20 bg-card p-5 shadow-sm sm:p-6">
      <Confetti burst={burst} />
      <div className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold text-muted-foreground">
        <span className="min-w-0 truncate">{quizTitle}</span>
        <span className="flex shrink-0 items-center gap-2">
          {t("kids.questionCounter", { current: index + 1, total: list.length })}
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Vypnúť zvuky" : "Zapnúť zvuky"}
            title={sound ? "Vypnúť zvuky" : "Zapnúť zvuky"}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </span>
      </div>
      <div className="mb-4 h-3 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${((index + (picked !== null ? 1 : 0)) / list.length) * 100}%` }}
        />
      </div>

      <div className="mb-5 aspect-[16/9] overflow-hidden rounded-2xl bg-muted">
        {current.image ? (
          <img
            key={current.image}
            src={current.image}
            alt={current.imageAlt}
            width={384}
            height={384}
            loading={index === 0 ? "eager" : "lazy"}
            className="h-full w-full object-cover"
          />
        ) : topic ? (
          <TopicArt topic={topic} className="h-full" emojiSize="text-8xl" />
        ) : null}
      </div>

      <p className="kids-font text-2xl font-bold leading-snug text-foreground sm:text-3xl">
        {current.q}
      </p>
      <ReadAloud key={index} text={readText} label="Prečítaj otázku" className="mt-2" />

      <div className="mt-4 grid gap-3">
        {current.options.map((opt, i) => {
          const isCorrect = i === current.correct;
          const state =
            picked === null ? "idle" : isCorrect ? "correct" : picked === i ? "wrong" : "dim";
          return (
            <button
              key={opt}
              type="button"
              onClick={() => pick(i)}
              disabled={picked !== null}
              className={[
                "flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left text-lg font-semibold transition active:scale-[0.99]",
                state === "idle" &&
                  "border-border bg-background hover:border-primary hover:bg-accent/50",
                state === "correct" && "border-success bg-success/15 text-foreground",
                state === "wrong" && "border-destructive bg-destructive/15 text-foreground",
                state === "dim" && "border-border bg-background opacity-50",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span
                className={[
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-extrabold",
                  state === "correct"
                    ? "bg-success text-white"
                    : state === "wrong"
                      ? "bg-destructive text-white"
                      : "bg-primary/15 text-primary",
                ].join(" ")}
                aria-hidden
              >
                {state === "correct" ? (
                  <Check className="h-5 w-5" />
                ) : state === "wrong" ? (
                  <X className="h-5 w-5" />
                ) : (
                  LETTERS[i]
                )}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div
          className={`mt-4 rounded-2xl p-4 ${picked === current.correct ? "bg-success/10" : "bg-destructive/10"}`}
          aria-live="polite"
        >
          <p className="kids-font text-xl font-bold text-foreground">
            {picked === current.correct ? "🎉 Výborne!" : "🤔 Skoro!"}
          </p>
          {picked !== current.correct ? (
            <p className="mt-1 text-base font-semibold text-foreground">
              Správna odpoveď: {LETTERS[current.correct]} – {current.options[current.correct]}
            </p>
          ) : null}
          <p className="mt-1 text-base text-foreground">{current.why}</p>
          <Button ref={nextRef} onClick={next} className="mt-4" size="lg">
            {index + 1 >= list.length ? t("kids.showResult") : t("kids.nextQuestion")}
          </Button>
        </div>
      )}
    </div>
  );
}
