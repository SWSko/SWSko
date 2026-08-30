import { useMemo, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuizQuestion } from "@/lib/kids-quiz";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function KidsQuiz({
  questions,
  title = "Kvíz",
  randomize = false,
}: {
  questions: QuizQuestion[];
  title?: string;
  randomize?: boolean;
}) {
  const [round, setRound] = useState(0);
  const list = useMemo(
    () => (randomize ? shuffle(questions) : questions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, randomize, round],
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const current = list[index];

  function pick(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === current.correct) setScore((s) => s + 1);
  }

  function next() {
    if (index + 1 >= list.length) {
      setDone(true);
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
      pct === 100
        ? "Perfektne! Si malý meteorológ."
        : pct >= 60
          ? "Veľmi dobre! Ešte kúsok a budeš expert."
          : "Skús to znova — prečítaj si tému ešte raz.";
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Výsledok
        </p>
        <p className="mt-2 text-4xl font-extrabold text-foreground">
          {score} / {list.length}
        </p>
        <p className="mt-2 text-lg text-muted-foreground">{message}</p>
        <Button onClick={restart} className="mt-5" size="lg">
          <RotateCcw className="mr-2 h-4 w-4" /> Skúsiť znova
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between text-sm font-semibold text-muted-foreground">
        <span>{title}</span>
        <span>
          Otázka {index + 1} / {list.length}
        </span>
      </div>
      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${((index + (picked !== null ? 1 : 0)) / list.length) * 100}%` }}
        />
      </div>

      {(() => {
        const QIcon = current.icon;
        const tone = current.tone ?? "info";
        const toneClass =
          tone === "danger"
            ? "bg-destructive/10 text-destructive"
            : tone === "safe"
              ? "bg-success/10 text-success"
              : "bg-primary/10 text-primary";
        return (
          <div className={`mb-4 flex h-28 items-center justify-center rounded-2xl ${toneClass}`}>
            <QIcon className="h-16 w-16" strokeWidth={1.6} aria-hidden="true" />
          </div>
        );
      })()}

      <p className="text-xl font-bold leading-snug text-foreground sm:text-2xl">{current.q}</p>

      <div className="mt-4 grid gap-3">
        {current.options.map((opt, i) => {
          const isCorrect = i === current.correct;
          const state =
            picked === null
              ? "idle"
              : isCorrect
                ? "correct"
                : picked === i
                  ? "wrong"
                  : "dim";
          return (
            <button
              key={opt}
              type="button"
              onClick={() => pick(i)}
              disabled={picked !== null}
              className={[
                "flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-4 text-left text-base font-medium transition sm:text-lg",
                state === "idle" && "border-border bg-background hover:border-primary hover:bg-accent/40",
                state === "correct" && "border-success bg-success/15 text-foreground",
                state === "wrong" && "border-destructive bg-destructive/15 text-foreground",
                state === "dim" && "border-border bg-background opacity-50",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span>{opt}</span>
              {state === "correct" && <Check className="h-5 w-5 shrink-0 text-success" />}
              {state === "wrong" && <X className="h-5 w-5 shrink-0 text-destructive" />}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="mt-4 rounded-xl bg-muted/60 p-4">
          <p className="text-base text-foreground">
            {picked === current.correct ? "Správne! " : "Správna odpoveď je iná. "}
            {current.why}
          </p>
          <Button onClick={next} className="mt-4" size="lg">
            {index + 1 >= list.length ? "Ukázať výsledok" : "Ďalšia otázka"}
          </Button>
        </div>
      )}
    </div>
  );
}
