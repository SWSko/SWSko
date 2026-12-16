import { Link } from "@tanstack/react-router";
import { KIDS_TOPICS } from "@/lib/kids-content";
import { quizPassed, resetKidsProgress, useKidsProgress } from "@/lib/kids-progress";
import KidsDiploma from "@/components/kids/KidsDiploma";

/** Prehľad pokroku: prečítané témy, splnené kvízy a odznak. */
export default function KidsProgressCard() {
  const p = useKidsProgress();
  const total = KIDS_TOPICS.length;
  const read = KIDS_TOPICS.filter((t) => p.read.includes(t.slug)).length;
  const passed = KIDS_TOPICS.filter((t) => quizPassed(p.quiz[t.slug])).length;
  const done = read === total && passed === total;
  const pct = Math.round(((read + passed) / (2 * total)) * 100);

  return (
    <section className="rounded-3xl border-2 border-primary/20 bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-foreground">
          {done ? "🏆 Si malý meteorológ!" : "Tvoja cesta"}
        </h2>
        {read + passed > 0 ? (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Naozaj začať odznova? Pokrok sa vymaže.")) resetKidsProgress();
            }}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Začať odznova
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Prečítané témy:{" "}
        <b className="text-foreground">
          {read} / {total}
        </b>{" "}
        · Splnené kvízy:{" "}
        <b className="text-foreground">
          {passed} / {total}
        </b>
      </p>
      <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(90deg,#e5487d,#f2791c,#e0a800,#14a37f,#2f80ed,#7b4fd6)",
          }}
        />
      </div>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Odznaky tém">
        {KIDS_TOPICS.map((t) => {
          const r = p.read.includes(t.slug);
          const q = quizPassed(p.quiz[t.slug]);
          return (
            <li key={t.slug}>
              <Link
                to="/deti/$tema"
                params={{ tema: t.slug }}
                title={`${t.title}: ${r ? "prečítané" : "neprečítané"}, kvíz ${q ? "splnený" : "nesplnený"}`}
                className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 text-2xl transition hover:scale-105"
                style={{
                  borderColor: q ? (t.color ?? "#2f80ed") : r ? `${t.color}88` : "var(--border)",
                  background: q ? `${t.color}22` : "var(--card)",
                  filter: r || q ? undefined : "grayscale(1)",
                  opacity: r || q ? 1 : 0.55,
                }}
              >
                <span aria-hidden>{t.emoji}</span>
                {q ? (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-success px-1 text-[10px] font-bold text-white">
                    ★
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {!done ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Prečítaj všetky témy a sprav ich kvízy aspoň na 60 % – získaš diplom malého meteorológa.
        </p>
      ) : (
        <KidsDiploma line={`prešiel/prešla všetkými ${total} témami počasia na swsko.sk`} />
      )}
    </section>
  );
}
