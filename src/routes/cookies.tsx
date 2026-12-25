import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/cookies" },
      { title: "Cookies — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Zásady používania súborov cookies na stránke Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Cookies — Severe Weather Slovakia" },
      { property: "og:description", content: "Ako používame cookies." },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/cookies" }],
  }),
  component: CookiesPage,
});

function CookiesPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 prose prose-invert prose-sm sm:prose-base">
      <h1>Zásady používania cookies</h1>
      <p>
        Táto stránka používa iba nevyhnutné súbory cookies potrebné pre správne fungovanie webu
        (prihlásenie, bezpečnosť, uloženie preferencií).
      </p>
      <h2>Aké cookies používame</h2>
      <ul>
        <li>
          <strong>Nevyhnutné:</strong> udržiavajú prihlásenie a stav aplikácie.
        </li>
        <li>
          <strong>Funkčné:</strong> ukladajú vaše preferencie (napr. vzhľad webu alebo zavretie
          lišty o cookies).
        </li>
      </ul>
      <h2>Cookies tretích strán</h2>
      <p>Nepoužívame reklamné ani sledovacie cookies tretích strán.</p>
      <h2>Správa cookies</h2>
      <p>Cookies môžete kedykoľvek zmazať v nastaveniach vášho prehliadača.</p>
      <p className="text-sm text-muted-foreground">
        Posledná aktualizácia: {new Date().toLocaleDateString("sk-SK")}
      </p>
    </article>
  );
}
