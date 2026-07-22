import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/gdpr")({
  head: () => ({
    meta: [
      { title: "Ochrana súkromia (GDPR) — Severe Weather Slovakia" },
      { name: "description", content: "Informácie o spracúvaní osobných údajov na Severe Weather Slovakia." },
      { property: "og:title", content: "Ochrana súkromia (GDPR) — Severe Weather Slovakia" },
      { property: "og:description", content: "Ako spracúvame vaše osobné údaje." },
    ],
  }),
  component: GdprPage,
});

function GdprPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 prose prose-invert prose-sm sm:prose-base">
      <h1>Ochrana súkromia (GDPR)</h1>
      <p>Túto stránku prevádzkuje komunita Severe Weather Slovakia. Rešpektujeme vaše súkromie a spracúvame len údaje potrebné pre chod portálu.</p>
      <h2>Aké údaje spracúvame</h2>
      <ul>
        <li><strong>Registračné údaje:</strong> e-mail, používateľské meno, heslo (uložené v zašifrovanej podobe).</li>
        <li><strong>Používateľský obsah:</strong> hlásenia, komentáre, diskusné príspevky.</li>
        <li><strong>Technické údaje:</strong> nevyhnutné cookies pre prihlásenie.</li>
      </ul>
      <h2>Účel spracúvania</h2>
      <p>Údaje slúžia výhradne na prevádzku portálu (autentifikácia, zobrazenie autora príspevku, moderácia).</p>
      <h2>Poskytovanie tretím stranám</h2>
      <p>Osobné údaje neposkytujeme tretím stranám na marketingové účely. Používame technického poskytovateľa cloudových služieb na hosťovanie dát.</p>
      <h2>Vaše práva</h2>
      <ul>
        <li>Právo na prístup k údajom a ich opravu.</li>
        <li>Právo na vymazanie účtu a súvisiacich údajov.</li>
        <li>Právo namietať proti spracúvaniu.</li>
      </ul>
      <p>Žiadosti smerujte na <a href="mailto:info@severeweather.sk">info@severeweather.sk</a>.</p>
      <h2>Doba uchovávania</h2>
      <p>Údaje uchovávame po dobu existencie účtu. Hlásenia po 45 minútach zmiznú z verejnej mapy.</p>
      <p className="text-sm text-muted-foreground">Posledná aktualizácia: {new Date().toLocaleDateString("sk-SK")}</p>
    </article>
  );
}