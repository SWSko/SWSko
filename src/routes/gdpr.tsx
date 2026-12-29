import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/gdpr")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/gdpr" },
      { title: "Ochrana súkromia (GDPR) — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Informácie o spracúvaní osobných údajov na Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Ochrana súkromia (GDPR) — Severe Weather Slovakia" },
      { property: "og:description", content: "Ako spracúvame vaše osobné údaje." },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/gdpr" }],
  }),
  component: GdprPage,
});

function GdprPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 prose prose-invert prose-sm sm:prose-base">
      <h1>Zásady ochrany osobných údajov (GDPR)</h1>
      <p className="lead">
        Prevádzkovateľ spracúva osobné údaje v súlade s Nariadením Európskeho parlamentu a Rady (EÚ)
        2016/679 o ochrane fyzických osôb pri spracúvaní osobných údajov (GDPR) a Zákonom č. 18/2018
        Z. z. o ochrane osobných údajov.
      </p>

      <h2>1. Rozsah spracúvaných údajov a účel</h2>
      <p>Spracúvame nasledujúce kategórie údajov na uvedené účely:</p>

      <h3>A) Registračné údaje (e-mail, prezývka, heslo)</h3>
      <ul>
        <li>
          <strong>Účel:</strong> Vytvorenie a správa používateľského konta, možnosť pridávať
          príspevky, obnova zabudnutého hesla.
        </li>
        <li>
          <strong>Právny základ:</strong> Plnenie zmluvy (Čl. 6 ods. 1 písm. b) GDPR) – poskytovanie
          služby.
        </li>
      </ul>

      <h3>B) Geolokalizačné údaje (GPS súradnice)</h3>
      <ul>
        <li>
          <strong>Účel:</strong> Zobrazenie polohy meteorologického javu na mape. Údaj sa spracúva
          len vtedy, ak Používateľ dobrovoľne použije funkciu „Zistiť moju polohu" alebo manuálne
          zadá polohu.
        </li>
        <li>
          <strong>Právny základ:</strong> Súhlas dotknutej osoby (Čl. 6 ods. 1 písm. a) GDPR).
        </li>
      </ul>

      <h3>C) Údaje pre notifikácie (Push Token, e-mail, preferencie okresov)</h3>
      <ul>
        <li>
          <strong>Účel:</strong> Zasielanie upozornení o počasí podľa nastavení používateľa.
        </li>
        <li>
          <strong>Právny základ:</strong> Súhlas dotknutej osoby.
        </li>
      </ul>

      <h3>D) Miesta v profile (domovský okres, obec a obľúbené miesta)</h3>
      <ul>
        <li>
          <strong>Účel:</strong> Predpoveď a aktuálne počasie pre vaše miesto a upozornenia podľa
          okresu. Údaje sú dobrovoľné a obec sa ostatným používateľom nezobrazuje. V profile ich
          môžete kedykoľvek zmeniť alebo vymazať.
        </li>
        <li>
          <strong>Právny základ:</strong> Súhlas dotknutej osoby (Čl. 6 ods. 1 písm. a) GDPR).
        </li>
      </ul>

      <h3>E) Technické údaje a cookies (IP adresa, typ zariadenia)</h3>
      <ul>
        <li>
          <strong>Účel:</strong> Bezpečnosť portálu (ochrana pred DDOS), štatistika návštevnosti
          (Google Analytics).
        </li>
        <li>
          <strong>Právny základ:</strong> Oprávnený záujem prevádzkovateľa a súhlas (pri
          analytických cookies).
        </li>
      </ul>

      <h2>2. Príjemcovia údajov (tretie strany)</h2>
      <p>
        Vaše osobné údaje považujeme za dôverné. Nepredávame ich tretím stranám na marketingové
        účely. Údaje môžu byť sprístupnené iba týmto subjektom (Sprostredkovateľom), ktorí
        zabezpečujú technický chod služby:
      </p>
      <ul>
        <li>Poskytovateľ webhostingu a databázových služieb (serverová infraštruktúra).</li>
        <li>Google LLC (služba Google Analytics – anonymizované dáta).</li>
        <li>RainViewer / Blitzortung (iba anonymné požiadavky na mapové podklady).</li>
      </ul>

      <h2>3. Doba uchovávania</h2>
      <p>
        Osobné údaje spracúvame počas trvania registrácie Používateľa. Po zrušení konta sú údaje
        vymazané, pokiaľ neexistuje zákonná povinnosť ich uchovávať (napr. účtovníctvo, ak by došlo
        k plateným službám) alebo oprávnený záujem (obrana právnych nárokov). Hlásenia zmiznú z
        verejnej mapy po 45 minútach.
      </p>

      <h2>4. Práva dotknutej osoby</h2>
      <p>Podľa GDPR máte nasledujúce práva:</p>
      <ul>
        <li>
          <strong>Právo na prístup:</strong> Máte právo vedieť, aké údaje o vás máme.
        </li>
        <li>
          <strong>Právo na opravu:</strong> Môžete si údaje zmeniť v profile.
        </li>
        <li>
          <strong>Právo na vymazanie (zabudnutie):</strong> Máte právo požiadať o úplné zrušenie
          konta a výmaz údajov.
        </li>
        <li>
          <strong>Právo odvolať súhlas:</strong> Súhlas s notifikáciami alebo GPS môžete kedykoľvek
          zrušiť v nastaveniach zariadenia alebo profilu.
        </li>
        <li>
          <strong>Právo podať sťažnosť:</strong> Ak sa domnievate, že vaše práva boli porušené,
          môžete sa obrátiť na Úrad na ochranu osobných údajov SR.
        </li>
      </ul>

      <h2>Kontakt a uplatnenie práv</h2>
      <p>
        Pre uplatnenie vašich práv, žiadosť o výmaz údajov alebo otázky ohľadom ochrany súkromia nás
        kontaktujte na e-mailovej adrese: <a href="mailto:info@swsko.sk">info@swsko.sk</a>.
      </p>

      <p>
        <strong>Prevádzkovateľ:</strong> Severe Weather Slovakia, so sídlom Jasovská 3069/2, 851 07
        Bratislava – mestská časť Petržalka, IČO: 52577694.
      </p>

      <p className="text-sm text-muted-foreground">Posledná aktualizácia: 29. 12. 2026</p>
    </article>
  );
}
