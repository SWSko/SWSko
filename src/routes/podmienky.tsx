import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/podmienky")({
  head: () => ({
    meta: [
      { title: "Podmienky používania — Severe Weather Slovakia" },
      { name: "description", content: "Podmienky používania portálu Severe Weather Slovakia." },
      { property: "og:title", content: "Podmienky používania — Severe Weather Slovakia" },
      { property: "og:description", content: "Pravidlá používania portálu SWS." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 prose prose-invert prose-sm sm:prose-base">
      <h1>Podmienky používania</h1>
      <p>Používaním portálu Severe Weather Slovakia (ďalej "SWS") súhlasíte s nasledujúcimi podmienkami.</p>
      <h2>Charakter obsahu</h2>
      <p>SWS je komunitný projekt. Predpovede, radar a hlásenia majú informatívny charakter a nenahrádzajú oficiálne výstrahy SHMÚ.</p>
      <h2>Používateľské príspevky</h2>
      <ul>
        <li>Zodpovedáte za obsah, ktorý pridávate (hlásenia, komentáre, diskusné príspevky).</li>
        <li>Zakazuje sa pridávať urážlivý, klamlivý, nezákonný alebo spamový obsah.</li>
        <li>Vyhradzujeme si právo odstrániť obsah, ktorý porušuje pravidlá.</li>
      </ul>
      <h2>Obmedzenie zodpovednosti</h2>
      <p>SWS neručí za škody vzniknuté v dôsledku spoliehania sa na zverejnené informácie.</p>
      <h2>Zmeny podmienok</h2>
      <p>Podmienky môžeme kedykoľvek aktualizovať. O významných zmenách budeme informovať.</p>
      <p className="text-sm text-muted-foreground">Posledná aktualizácia: {new Date().toLocaleDateString("sk-SK")}</p>
    </article>
  );
}