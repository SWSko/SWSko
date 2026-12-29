import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { getTopic } from "@/lib/kids-content";
import { getQuiz } from "@/lib/kids-quiz";
import { WORKSHEET_STATEMENTS } from "@/lib/kids-worksheet";

export const Route = createFileRoute("/deti/$tema/pracovny-list")({
  loader: async ({ params }) => {
    // až pri otvorení témy, aby sa detský obsah nesťahoval na každej stránke
    const { getTopic } = await import("@/lib/kids-content");
    const topic = getTopic(params.tema);
    if (!topic) throw notFound();
    return { slug: topic.slug, title: topic.title };
  },
  head: ({ loaderData: topic }) => {
    const title = topic
      ? `Pracovný list: ${topic.title} — počasie pre deti | SWS`
      : "Pracovný list";
    return {
      meta: [
        { title },
        {
          name: "description",
          content: topic
            ? `Pracovný list na vytlačenie k téme ${topic.title} pre žiakov 7–10 rokov.`
            : "",
        },
      ],
      links: topic
        ? [{ rel: "canonical", href: `https://swsko.sk/deti/${topic.slug}/pracovny-list` }]
        : [],
    };
  },
  component: WorksheetPage,
});

/** Rovnaké zamiešanie pri každom vykreslení (server aj prehliadač). */
function seededShuffle<T>(arr: T[], seedText: string): T[] {
  let seed = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LETTERS = ["A", "B", "C", "D"];

function WorksheetPage() {
  const { slug } = Route.useLoaderData();
  const topic = getTopic(slug)!;
  const color = topic.color ?? "#2f80ed";

  const steps = topic.howItWorks.map((s, i) => ({ ...s, order: i + 1 }));
  let mixed = seededShuffle(steps, slug);
  if (mixed.every((s, i) => s.order === i + 1)) mixed = [...mixed].reverse();

  const rules = seededShuffle(WORKSHEET_STATEMENTS[slug] ?? [], slug + "-rules");
  const questions = getQuiz(slug).slice(0, 4);

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 print:p-0">
      <div className="mx-auto max-w-3xl print:max-w-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to="/deti/$tema"
            params={{ tema: slug }}
            className="text-sm font-semibold text-primary hover:underline"
          >
            ← Späť na tému {topic.title}
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-base font-bold text-primary-foreground shadow transition hover:opacity-90"
          >
            <Printer className="h-4 w-4" /> Vytlačiť pracovný list
          </button>
        </div>

        <article className="rounded-3xl border-2 bg-white p-6 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-8">
          <header
            className="flex flex-col justify-between gap-4 border-b-2 pb-4 sm:flex-row sm:items-start print:flex-row"
            style={{ borderColor: color }}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pracovný list · Počasie pre deti
              </p>
              <h1 className="mt-1 text-4xl font-extrabold">
                {topic.emoji} {topic.title}
              </h1>
            </div>
            <div className="grid shrink-0 gap-3 pt-1 text-sm">
              <span>Meno: ______________________</span>
              <span>Dátum: _____________________</span>
            </div>
          </header>

          <section className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-bold">
              1. Zoraď kroky – do krúžku napíš poradie 1 až {steps.length}
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {mixed.map((s) => (
                <li
                  key={s.step}
                  className="flex items-start gap-3 rounded-xl border-2 border-slate-200 p-3"
                >
                  <span
                    className="mt-0.5 h-9 w-9 shrink-0 rounded-full border-2 border-slate-400"
                    aria-hidden
                  />
                  <span>
                    <b>
                      {s.emoji} {s.step}
                    </b>
                    <br />
                    <span className="text-sm text-slate-600">{s.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-bold">
              2. Je to správne? Zakrúžkuj ✔ (správne) alebo ✘ (nesprávne)
            </h2>
            <ul className="mt-3 grid gap-2">
              {rules.map((r) => (
                <li
                  key={r.text}
                  className="flex items-center justify-between gap-3 rounded-xl border-2 border-slate-200 px-3 py-2"
                >
                  <span>{r.text}</span>
                  <span className="shrink-0 text-xl tracking-widest text-slate-500">✔ ✘</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-bold">3. Zakrúžkuj správnu odpoveď</h2>
            <ol className="mt-3 grid gap-3">
              {questions.map((q, i) => (
                <li key={q.q}>
                  <p className="font-semibold">
                    {i + 1}. {q.q}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-6 gap-y-1 pl-4">
                    {q.options.map((o, j) => (
                      <span key={o}>
                        <b>{LETTERS[j]})</b> {o}
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-bold">4. Nakresli</h2>
            <p className="mt-1 text-slate-600">
              Nakresli obrázok k téme „{topic.title}“ a ukáž na ňom, čo urobíš, aby si bol v
              bezpečí.
            </p>
            <div className="mt-3 h-56 rounded-2xl border-2 border-dashed border-slate-300" />
          </section>

          <section className="mt-6 break-inside-avoid">
            <h2 className="text-xl font-bold">5. Pokus doma alebo v škole</h2>
            <p className="mt-1">{topic.teacher.experiment}</p>
            <p className="mt-2 text-slate-600">Čo som pozoroval/a:</p>
            <div className="mt-1 space-y-5 pt-3">
              <div className="border-b border-slate-300" />
              <div className="border-b border-slate-300" />
            </div>
          </section>

          <footer className="mt-6 text-xs text-slate-500">
            swsko.sk/deti · Severe Weather Slovakia
          </footer>

          <section className="mt-10 border-t-2 border-dashed border-slate-300 pt-4 text-sm print:break-before-page">
            <h2 className="text-base font-bold">Riešenie (pre učiteľku / rodiča)</h2>
            <p className="mt-1">
              <b>1.</b> {mixed.map((s) => `${s.step} = ${s.order}`).join(" · ")}
            </p>
            <p className="mt-1">
              <b>2.</b> {rules.map((r, i) => `${i + 1}. ${r.ok ? "✔" : "✘"}`).join(" · ")}
            </p>
            <p className="mt-1">
              <b>3.</b> {questions.map((q, i) => `${i + 1}. ${LETTERS[q.correct]}`).join(" · ")}
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
