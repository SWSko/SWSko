import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  CloudSun,
  MapPin,
  MessageSquare,
  Newspaper,
  Radar,
  Star,
  UserCircle2,
  Zap,
} from "lucide-react";
import imgUvod from "@/assets/navod/uvod.png";
import imgPocasie from "@/assets/navod/pocasie.png";
import imgPredpovede from "@/assets/navod/predpovede.png";
import imgRadar from "@/assets/navod/radar.png";
import imgBlesky from "@/assets/navod/blesky.png";
import imgHlasenia from "@/assets/navod/hlasenia.png";
import imgAktuality from "@/assets/navod/aktuality.png";
import imgDiskusia from "@/assets/navod/diskusia.png";

export const Route = createFileRoute("/navod")({
  head: () => ({
    meta: [
      { title: "Návod na použitie — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Kompletný návod k aplikácii Severe Weather Slovakia: teploty, radar, blesky, hlásenia, notifikácie a profil krok za krokom.",
      },
      { property: "og:title", content: "Návod na použitie — Severe Weather Slovakia" },
      {
        property: "og:description",
        content:
          "Ako používať radar, blesky, hlásenia počasia, obľúbené stanice a push notifikácie.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NavodPage,
});

type Section = {
  id: string;
  title: string;
  icon: typeof CloudSun;
  image?: string;
  intro: string;
  steps: string[];
  to?: string;
  linkLabel?: string;
};

const SECTIONS: Section[] = [
  {
    id: "uvod",
    title: "Úvodná obrazovka",
    icon: CloudSun,
    image: imgUvod,
    to: "/",
    linkLabel: "Otvoriť úvod",
    intro:
      "Domovská stránka je rýchly prehľad toho, čo sa práve deje nad Slovenskom.",
    steps: [
      "Flash news — krátke aktuálne správy a upozornenia na búrky. Zobrazujú sa posledné tri, tlačidlom „Zobraziť všetky“ rozbalíte zvyšok.",
      "Namerané teploty — najvyššia a najnižšia aktuálna teplota na Slovensku vrátane denného maxima a minima.",
      "Obľúbené stanice — ak ste prihlásený, hneď na úvode uvidíte meteoúdaje zo staníc, ktoré ste si označili hviezdičkou.",
      "Hornou navigáciou (na mobile ikonou menu) sa dostanete do všetkých ostatných sekcií.",
    ],
  },
  {
    id: "teploty",
    title: "Aktuálne teploty a meteostanice",
    icon: Star,
    image: imgPocasie,
    to: "/pocasie",
    linkLabel: "Otvoriť teploty",
    intro:
      "Živé merania zo staníc SHMÚ, aktualizované každú minútu.",
    steps: [
      "Vo vyhľadávacom poli napíšte názov obce alebo stanice. Diakritika nie je potrebná — „Kopcany“ nájde aj „Kopčany“.",
      "Kliknutím na stanicu otvoríte detail s teplotou, vlhkosťou, vetrom, tlakom a ďalšími údajmi.",
      "Hviezdičkou pri stanici si ju pridáte medzi obľúbené (môžete ich mať viac). Obľúbené sa potom zobrazujú na úvodnej obrazovke.",
      "Tabuľku je možné zoradiť podľa teploty alebo názvu.",
    ],
  },
  {
    id: "predpovede",
    title: "Predpovede",
    icon: Newspaper,
    image: imgPredpovede,
    to: "/predpovede",
    linkLabel: "Otvoriť predpovede",
    intro:
      "Predpovede pripravuje tím SWS — text doplnený o mapy a grafiku.",
    steps: [
      "V zozname vidíte náhľad každej predpovede s dátumom vydania.",
      "Kliknutím na predpoveď zobrazíte celý text aj obrázky vo veľkom.",
      "Ak máte zapnuté notifikácie na predpovede, o novej sa dozviete cez zvonček aj push správou na telefóne.",
    ],
  },
  {
    id: "radar",
    title: "Radar zrážok",
    icon: Radar,
    image: imgRadar,
    to: "/radar",
    linkLabel: "Otvoriť radar",
    intro:
      "Animovaný radar zrážok nad Slovenskom a okolím z posledných 20 minút.",
    steps: [
      "Animácia sa prehráva zo štyroch posledných snímok, takže vidíte smer pohybu zrážok.",
      "Prehrávanie viete pozastaviť a posúvať sa po jednotlivých snímkach.",
      "Intenzita zrážok je farebne odlíšená — od slabého dažďa po prívalové zrážky.",
      "Mapu je možné približovať a posúvať na svoj región.",
    ],
  },
  {
    id: "blesky",
    title: "Blesky",
    icon: Zap,
    image: imgBlesky,
    to: "/blesky",
    linkLabel: "Otvoriť blesky",
    intro:
      "Samostatná mapa bleskových výbojov v reálnom čase (zdroj Blitzortung).",
    steps: [
      "Nové výboje sa objavujú okamžite, ako sú zaznamenané.",
      "Staršie výboje postupne blednú, takže hneď vidíte, kde je búrka najaktívnejšia.",
      "Výboje sa zoskupujú do búrkových buniek — na mape je vyfarbená len oblasť, kde blesky reálne udreli, nie celý okres.",
      "Bunky sú v zozname pod mapou pomenované podľa okresov, v ktorých sa vyskytujú (napr. „Pezinok / Senec“).",
      "Smer postupu bunky vzniká kombináciou pohybu zrážok z radarových snímok a smeru posledných 10 výbojov v danej bunke. Zobrazuje sa slovne (napr. „postupuje na SV“), bez rýchlosti a šípok.",
      "Administrátori si môžu stiahnuť obrázok s prehľadom búrkových buniek na zdieľanie na sociálnych sieťach.",
      "Ak sa v jednom okrese objaví 5 a viac výbojov krátko po sebe, vzniká hlásenie o búrke a flash news.",
    ],
  },
  {
    id: "vietor",
    title: "Vietor",
    icon: Zap,
    image: imgBlesky,
    to: "/vietor",
    linkLabel: "Otvoriť mapu vetra",
    intro:
      "Mapa nameraných nárazov vetra zo staníc SHMÚ za poslednú hodinu.",
    steps: [
      "Každá stanica s výrazným nárazom je na mape vyznačená krúžkom — čím silnejší vietor, tým väčší a výraznejší.",
      "Rýchlosť sa uvádza v km/h, farba rozlišuje tri úrovne: nad 54, nad 72 a nad 90 km/h.",
      "Pod mapou je rebríček najsilnejších nárazov aj s okresom.",
      "Pri náraze nad 54 km/h vzniká hlásenie „Silný vietor“, nad 72 km/h aj flash news a upozornenie pre používateľov s daným alebo susedným okresom.",
      "Notifikácie o vetre si viete zapnúť či vypnúť v profile.",
      "Administrátori si môžu stiahnuť obrázok s prehľadom nárazov na zdieľanie.",
    ],
  },
  {
    id: "hlasenia",
    title: "Hlásenia počasia",
    icon: MapPin,
    image: imgHlasenia,
    to: "/hlasenia",
    linkLabel: "Otvoriť hlásenia",
    intro:
      "Komunitná mapa Slovenska, kde sa farebne vyznačujú nahlásené javy podľa okresov.",
    steps: [
      "Vo formulári vyberte obec (stačí začať písať, mestá ako Bratislava a Košice sú rozdelené na mestské časti), zvoľte jav a prípadne pridajte poznámku.",
      "Po odoslaní dostanete potvrdenie a hlásenie sa hneď premietne na mape.",
      "Každý jav má vlastnú farbu — búrka, dážď, krupobitie, sneženie, vietor a ďalšie.",
      "Hlásenia sú platné 45 minút, potom automaticky zmiznú z mapy.",
      "Administrátori môžu hlásenia mazať a stiahnuť si súhrnný obrázok mapy na zdieľanie na sociálnych sieťach.",
    ],
  },
  {
    id: "aktuality",
    title: "Aktuality a SWSkopédia",
    icon: BookOpen,
    image: imgAktuality,
    to: "/aktuality",
    linkLabel: "Otvoriť aktuality",
    intro:
      "Články o počasí, rozbory situácií a vzdelávacia encyklopédia poveternostných javov.",
    steps: [
      "Aktuality sú rozdelené do kategórií — filtrovať môžete kliknutím na kategóriu.",
      "V zozname vidíte len náhľad; celý článok sa otvorí po rozkliknutí.",
      "SWSkopédia vysvetľuje odborné pojmy — od superciel po tlakové výše.",
    ],
  },
  {
    id: "diskusia",
    title: "Diskusia",
    icon: MessageSquare,
    image: imgDiskusia,
    to: "/diskusia",
    linkLabel: "Otvoriť diskusiu",
    intro:
      "Priestor na debatu o aktuálnom počasí s ostatnými priaznivcami.",
    steps: [
      "Na čítanie diskusie nepotrebujete účet, na písanie príspevkov áno.",
      "Vyberte tému a pridajte svoj príspevok do vlákna.",
      "Prosíme o slušnosť — príspevky porušujúce podmienky používania môžu byť odstránené.",
    ],
  },
];

const ACCOUNT_BLOCKS = [
  {
    icon: UserCircle2,
    title: "Účet a profil",
    items: [
      "Zaregistrovať sa môžete e-mailom alebo prihlásením cez Google.",
      "Účty z pôvodného webu sa neprenášajú — zaregistrujte sa prosím nanovo.",
      "Pri zabudnutom hesle použite odkaz „Zabudnuté heslo“ na prihlasovacej stránke.",
      "V profile si zmeníte meno a ostatné údaje — nezabudnite kliknúť na „Uložiť“.",
    ],
  },
  {
    icon: Bell,
    title: "Notifikácie",
    items: [
      "Zvonček v hornej lište zobrazuje všetky upozornenia; jednotlivé si viete zmazať.",
      "V profile prepínačmi určíte, čo chcete dostávať: flash news, predpovede, aktuality a hlásenia.",
      "Push notifikácie na telefón povolíte priamo v profile (prehliadač sa opýta na povolenie).",
      "Vyberte si domovský okres — upozornenia na hlásenia a búrky vám prídu z vášho okresu aj zo susedných okresov.",
      "Prepínač „Búrky z celého Slovenska“ zapnete, ak chcete búrkové upozornenia z celej krajiny.",
    ],
  },
  {
    icon: Star,
    title: "Obľúbené a aplikácia v telefóne",
    items: [
      "Obľúbené stanice (hviezdička) sa zobrazujú na úvodnej obrazovke aj s podrobnými meteoúdajmi.",
      "V profile si viete zvoliť aj obľúbené mestá.",
      "Stránku si môžete nainštalovať ako aplikáciu na plochu telefónu (v prehliadači „Pridať na plochu“).",
      "Po inštalácii funguje ako bežná appka vrátane ikony a push notifikácií.",
    ],
  },
];

function NavodPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Nápoveda
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Návod na použitie
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Prehľad všetkého, čo sa dá v Severe Weather Slovakia robiť — od radaru a
          bleskov cez komunitné hlásenia až po notifikácie na telefón.
        </p>
      </header>

      <nav className="mt-8 rounded-2xl border border-border bg-card/60 p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Obsah
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
              >
                <s.icon className="h-3.5 w-3.5" />
                {s.title}
              </a>
            </li>
          ))}
          <li>
            <a
              href="#ucet"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
            >
              <UserCircle2 className="h-3.5 w-3.5" />
              Účet, notifikácie a appka
            </a>
          </li>
        </ul>
      </nav>

      <div className="mt-10 space-y-12">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <s.icon className="h-5 w-5" />
              </span>
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {s.title}
              </h2>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{s.intro}</p>

            {s.image && (
              <figure className="mt-5 overflow-hidden rounded-2xl border border-border bg-card/60">
                <img
                  src={s.image}
                  alt={`Ukážka sekcie ${s.title} v aplikácii Severe Weather Slovakia`}
                  loading="lazy"
                  className="w-full"
                />
              </figure>
            )}

            <ul className="mt-5 space-y-2.5">
              {s.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="text-foreground/90">{step}</span>
                </li>
              ))}
            </ul>

            {s.to && (
              <Link
                to={s.to}
                className="mt-5 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                {s.linkLabel}
              </Link>
            )}
          </section>
        ))}

        <section id="ucet" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <UserCircle2 className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Účet, notifikácie a aplikácia v telefóne
            </h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {ACCOUNT_BLOCKS.map((b) => (
              <div
                key={b.title}
                className="rounded-2xl border border-border bg-card/60 p-5"
              >
                <div className="flex items-center gap-2">
                  <b.icon className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">{b.title}</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {b.items.map((it) => (
                    <li key={it} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-12 rounded-2xl border border-border bg-card/60 p-6 text-sm">
        <h2 className="text-base font-semibold">Nenašli ste odpoveď?</h2>
        <p className="mt-2 text-muted-foreground">
          Napíšte nám a radi pomôžeme.
        </p>
        <Link
          to="/kontakt"
          className="mt-4 inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent/40"
        >
          Kontaktovať nás
        </Link>
      </div>
    </div>
  );
}