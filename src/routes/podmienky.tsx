import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/podmienky")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/podmienky" },
      { title: "Podmienky používania — Severe Weather Slovakia" },
      { name: "description", content: "Podmienky používania portálu Severe Weather Slovakia." },
      { property: "og:title", content: "Podmienky používania — Severe Weather Slovakia" },
      { property: "og:description", content: "Pravidlá používania portálu SWS." },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/podmienky" }],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 prose prose-invert prose-sm sm:prose-base">
      <h1>Všeobecné podmienky používania (VOP)</h1>
      <p className="lead">
        Nasledujúce dokumenty upravujú vzťah medzi prevádzkovateľom a používateľom služby Severe
        Weather Slovakia. Prosíme, prečítajte si ich pozorne.
      </p>

      <h2>Článok I. – Úvodné ustanovenia</h2>
      <ol>
        <li>
          Tieto Všeobecné podmienky používania (ďalej len „Podmienky") upravujú práva a povinnosti
          pri používaní webovej aplikácie a portálu Severe Weather Slovakia (ďalej len „Služba"
          alebo „Portál"), dostupného na internetovej doméne <strong>swsko.sk</strong>.
        </li>
        <li>
          Prevádzkovateľom Služby je: <strong>Severe Weather Slovakia</strong>, so sídlom Jasovská
          3069/2, 851 07 Bratislava – mestská časť Petržalka, IČO: <strong>52577694</strong> (ďalej
          len „Prevádzkovateľ").
        </li>
        <li>
          Používateľom je každá fyzická alebo právnická osoba, ktorá navštívi Portál, zaregistruje
          sa, alebo využíva jeho funkcie (ďalej len „Používateľ").
        </li>
        <li>
          Používaním Portálu Používateľ vyjadruje svoj súhlas s týmito Podmienkami. Ak Používateľ s
          Podmienkami nesúhlasí, je povinný Portál prestať používať.
        </li>
      </ol>

      <h2>Článok II. – Charakter služby a vylúčenie zodpovednosti</h2>
      <ol>
        <li>
          Účelom Portálu je komunitné zdieľanie informácií o meteorologických javoch (citizen
          science), zobrazenie radarových dát a poskytovanie informatívnych predpovedí počasia.
        </li>
        <li>
          <strong>VYLÚČENIE ZODPOVEDNOSTI:</strong> Všetky informácie zverejnené na Portáli (vrátane
          varovaní, predpovedí a hlásení iných používateľov) majú výlučne informatívny a orientačný
          charakter. Portál nenahrádza oficiálne výstražné spravodajstvo Slovenského
          hydrometeorologického ústavu (SHMÚ) ani pokyny Integrovaného záchranného systému (IZS).
        </li>
        <li>
          Prevádzkovateľ nenesie žiadnu zodpovednosť za:
          <ul>
            <li>
              Škody na majetku, zdraví alebo živote spôsobené počasím, a to aj v prípade, ak boli
              alebo neboli na Portáli predpovedané.
            </li>
            <li>
              Rozhodnutia, ktoré Používateľ urobí na základe informácií z Portálu (napr. organizácia
              podujatí, cestovanie).
            </li>
            <li>
              Dočasnú nedostupnosť Služby, výpadky servera alebo nepresnosť radarových dát tretích
              strán.
            </li>
          </ul>
        </li>
      </ol>

      <h2>Článok III. – Registrácia a používateľské konto</h2>
      <ol>
        <li>
          Niektoré funkcie (pridávanie hlásení, chat, notifikácie) sú dostupné len registrovaným
          Používateľom.
        </li>
        <li>
          Používateľ je povinný pri registrácii uvádzať pravdivé údaje. Jeden Používateľ môže mať
          iba jedno konto.
        </li>
        <li>
          Používateľ je zodpovedný za bezpečnosť svojho hesla. Prevádzkovateľ nezodpovedá za
          zneužitie konta treťou osobou, ak k nemu došlo vinou Používateľa.
        </li>
        <li>
          Prevádzkovateľ si vyhradzuje právo zrušiť konto Používateľa, ktorý porušuje tieto
          Podmienky, a to aj bez predchádzajúceho upozornenia.
        </li>
      </ol>

      <h2>Článok IV. – Obsah používateľa a autorské práva</h2>
      <ol>
        <li>
          Používateľ môže na Portál nahrávať fotografie, videá a textové informácie (ďalej len
          „Používateľský obsah").
        </li>
        <li>
          <strong>Licencia:</strong> Nahraním Používateľského obsahu udeľuje Používateľ
          Prevádzkovateľovi nevýhradnú, územne neobmedzenú, časovo neobmedzenú (trvalú) a
          bezodplatnú licenciu na použitie tohto obsahu. Licencia zahŕňa právo Prevádzkovateľa obsah
          zverejniť, upraviť (napr. orezanie, kompresia), spájať s inými dielami a šíriť
          prostredníctvom Portálu a sociálnych sietí Prevádzkovateľa (Facebook, Instagram a pod.) za
          účelom informovania verejnosti.
        </li>
        <li>
          <strong>Záruka Používateľa:</strong> Používateľ vyhlasuje, že je autorom nahraného obsahu
          alebo má vysporiadané všetky autorské práva. Používateľ nesie plnú právnu zodpovednosť v
          prípade, ak nahrá cudzí obsah bez súhlasu autora a zaväzuje sa odškodniť Prevádzkovateľa v
          prípade nárokov tretích strán.
        </li>
      </ol>

      <h2>Článok V. – Pravidlá správania (Code of Conduct)</h2>
      <p>Na Portáli (v diskusiách, chate a hláseniach) je prísne zakázané:</p>
      <ul>
        <li>Zverejňovať vulgárny, agresívny, rasistický alebo inak urážlivý obsah.</li>
        <li>Šíriť poplašné správy (hoaxy) a nepravdivé informácie o počasí.</li>
        <li>Spamovať, vkladať reklamu alebo komerčné odkazy bez súhlasu Prevádzkovateľa.</li>
        <li>Vydávať sa za inú osobu, administrátora alebo zástupcu štátnych inštitúcií.</li>
      </ul>
      <p>
        V prípade porušenia týchto pravidiel má administrátor právo obsah okamžite vymazať a udeliť
        Používateľovi trvalý zákaz prístupu (BAN).
      </p>

      <p className="text-sm text-muted-foreground">
        Posledná aktualizácia: {new Date().toLocaleDateString("sk-SK")}
      </p>
    </article>
  );
}
