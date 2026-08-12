import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  CloudSun,
  CloudRain,
  MapPin,
  MessageSquare,
  Newspaper,
  Radar,
  RefreshCw,
  Search,
  Moon,
  Star,
  Thermometer,
  UserCircle2,
  Wind,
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
import imgZrazky from "@/assets/navod/zrazky.png";
import imgVietor from "@/assets/navod/vietor.png";
import imgAstronomia from "@/assets/navod/astronomia.png";
import imgHladanie from "@/assets/navod/hladanie.png";
import { ViewCounter } from "@/components/ViewCounter";
import MapLegendGuide from "@/components/MapLegendGuide";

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
  imageNote?: string;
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
    intro: "Domovská stránka je rýchly prehľad toho, čo sa práve deje nad Slovenskom.",
    steps: [
      "Flash news — krátke aktuálne správy a upozornenia na búrky. Zobrazujú sa posledné tri, tlačidlom „Zobraziť všetky“ rozbalíte zvyšok.",
      "Namerané teploty — najvyššia a najnižšia aktuálna teplota na Slovensku vrátane denného maxima a minima.",
      "Bez prihlásenia (verejná verzia) vidíte: flash news, namerané teploty, mapu hlásení a panel Astronómia dnes — teda všetko podstatné, čo sa práve deje.",
      "Moje počasie — po prihlásení a nastavení domovského okresu pribudne navrchu osobný panel pre váš okres: blesky, nárazy vetra, hlásenia, teplota najbližšej stanice a farebný pruh závažnosti.",
      "Mapa hlásení — priamo na úvode vidíte, kde sa práve hlási aké počasie.",
      "Obľúbené stanice — ak ste prihlásený, pribudne aj blok so stanicami, ktoré ste si označili hviezdičkou, vrátane šípky trendu teploty. Neprihlásený tento blok nevidí.",
      "Podrobné porovnanie oboch pohľadov nájdete nižšie v časti „Prihlásený vs. neprihlásený“.",
      "Astronómia dnes — východ a západ Slnka, fáza Mesiaca a najbližšia astronomická udalosť.",
      "Hlavné menu má položky: Domov, Počasie, Radar, Mapy, Astronómia, Návod a Komunita. Zvýraznená položka „Mapy“ je hlavná funkcia webu.",
      "Radar má vlastnú položku v menu. Ostatné mapy (Zrážky, Blesky, Vietor, Hlásenia) sú pod položkou „Mapy“ a prepínate ich lištou v hornej časti stránky.",
      "Na mobile menu otvoríte ikonou menu — skupiny sa po klepnutí rozbalia; „Mapy“ aj „Návod“ sú priame odkazy.",
      "V hornej lište nájdete aj lupu (vyhľadávanie), zvonček (upozornenia) a tlačidlo obnovenia aplikácie.",
    ],
  },
  {
    id: "moje-pocasie",
    title: "Moje počasie",
    icon: Thermometer,
    to: "/",
    linkLabel: "Otvoriť úvod",
    intro:
      "Osobný panel na úvodnej obrazovke pre váš domovský okres — vrátane trendu teploty.",
    steps: [
      "Domovský okres si nastavíte v profile; panel sa potom zobrazí automaticky po prihlásení.",
      "Panel ukazuje počet bleskov a hlásení za poslednú hodinu, najsilnejší náraz vetra a teplotu najbližšej stanice.",
      "Šípka pri teplote hovorí, či teplota za posledné ~2 hodiny stúpa (↗), klesá (↘) alebo je stabilná (–). Rovnaká šípka je aj pri obľúbených staniciach.",
    ],
  },
  {
    id: "teploty",
    title: "Aktuálne teploty a meteostanice",
    icon: Star,
    image: imgPocasie,
    to: "/pocasie",
    linkLabel: "Otvoriť teploty",
    intro: "Živé merania zo staníc SHMÚ, aktualizované každú minútu.",
    steps: [
      "Vo vyhľadávacom poli napíšte názov obce alebo stanice. Diakritika nie je potrebná — „Kopcany“ nájde aj „Kopčany“.",
      "Kliknutím na stanicu otvoríte detail s teplotou, vlhkosťou, vetrom, tlakom, trendom teploty a grafom vývoja za posledných 24 hodín.",
      "Hviezdičkou pri stanici si ju pridáte medzi obľúbené (môžete ich mať viac). Obľúbené sa potom zobrazujú na úvodnej obrazovke.",
      "Tabuľku je možné zoradiť podľa teploty alebo názvu.",
      "Obrázok s aktuálnymi teplotami na mape a dennými extrémami si môže stiahnuť ktokoľvek — tlačidlo je nad tabuľkou (Facebook aj Instagram Story).",
      "Záložka „Historické záznamy“ ukazuje najvyššiu a najnižšiu teplotu za jednotlivé dni aj s miestom merania.",
      "V historických záznamoch si viete vybrať dátum a v mape zobraziť denné maximum alebo denné minimum priamo pri jednotlivých staniciach.",
    ],
  },
  {
    id: "predpovede",
    title: "Predpovede",
    icon: Newspaper,
    image: imgPredpovede,
    to: "/predpovede",
    linkLabel: "Otvoriť predpovede",
    intro: "Predpovede pripravuje tím SWS — text doplnený o mapy a grafiku.",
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
    intro: "Animovaný radar zrážok nad Slovenskom a okolím z posledných 20 minút.",
    steps: [
      "Animácia sa prehráva zo štyroch posledných snímok, takže vidíte smer pohybu zrážok.",
      "Prehrávanie viete pozastaviť a posúvať sa po jednotlivých snímkach.",
      "Intenzita zrážok je farebne odlíšená — od slabého dažďa po prívalové zrážky.",
      "Prepínačom si viete zapnúť aj vrstvu oblačnosti zo satelitu (EUMETSAT).",
      "Mapu je možné približovať a posúvať na svoj región.",
    ],
  },
  {
    id: "mapy",
    title: "Mapy a prepínanie medzi nimi",
    icon: MapPin,
    image: imgHlasenia,
    imageNote:
      "Lišta nad mapou: klepnutím prepnete medzi Zrážkami, Bleskami, Vetrom a Hláseniami.",
    to: "/zrazky",
    linkLabel: "Otvoriť mapy",
    intro:
      "Položka „Mapy“ v menu združuje štyri mapy nad našou mapou okresov Slovenska.",
    steps: [
      "Kliknutím na „Mapy“ v hlavnom menu sa otvoria Zrážky — odtiaľ sa lištou hore prepnete na Blesky, Vietor alebo Hlásenia.",
      "Na mobile má lišta štyri dlaždice (ikona nad názvom), takže sa nikam neposúva a všetko je vidieť naraz.",
      "Aktívna mapa je v lište farebne zvýraznená; položka „Mapy“ ostáva zvýraznená v menu na všetkých štyroch mapách.",
      "Radar v tejto lište nie je — má vlastnú položku v hlavnom menu.",
      "Každá z týchto máp má pod sebou tlačidlo na stiahnutie obrázka pre Facebook aj Instagram Story.",
    ],
  },
  {
    id: "zrazky",
    title: "Zrážky",
    icon: CloudRain,
    image: imgZrazky,
    imageNote:
      "Hore vidno lištu na prepínanie máp — Zrážky, Blesky, Vietor a Hlásenia.",
    to: "/zrazky",
    linkLabel: "Otvoriť zrážky",
    intro:
      "Naša mapa okresov, na ktorej je vyfarbené len to územie, kde radar práve zachytáva zrážky.",
    steps: [
      "Farba rozlišuje intenzitu — od slabých zrážok cez dážď a výdatný dážď až po prívalový dážď s možnými krúpami.",
      "Vyfarbujú sa len reálne zasiahnuté oblasti, nie celé okresy; slabý radarový šum je odfiltrovaný.",
      "Nad mapou vidíte čas poslednej snímky, tlačidlom „Obnoviť“ si vyžiadate najnovšie dáta (inak sa obnovujú približne každých 5 minút).",
      "Ak nad Slovenskom neprší, mapa to napíše — žiadne falošné oblasti sa nezobrazia.",
      "Obrázok mapy zrážok si môže stiahnuť ktokoľvek — vo formáte pre príspevok na Facebook aj pre Instagram Story. Tlačidlo nájdete pod mapou.",
    ],
  },
  {
    id: "blesky",
    title: "Blesky",
    icon: Zap,
    image: imgBlesky,
    imageNote: "Ukážka zobrazenia počas búrkovej situácie s aktívnymi bunkami.",
    to: "/blesky",
    linkLabel: "Otvoriť blesky",
    intro: "Samostatná mapa bleskových výbojov v reálnom čase (zdroj Blitzortung).",
    steps: [
      "Nové výboje sa objavujú okamžite, ako sú zaznamenané.",
      "Staršie výboje postupne blednú, takže hneď vidíte, kde je búrka najaktívnejšia.",
      "Výboje sa zoskupujú do búrkových buniek — na mape je vyfarbená len oblasť, kde blesky reálne udreli, nie celý okres.",
      "Bunky sú v zozname pod mapou pomenované podľa okresov, v ktorých sa vyskytujú (napr. „Pezinok / Senec“).",
      "Smer postupu bunky vzniká kombináciou pohybu zrážok z radarových snímok a smeru posledných 10 výbojov v danej bunke. Zobrazuje sa slovne (napr. „postupuje na SV“), bez rýchlosti a šípok.",
      "Obrázok s prehľadom búrkových buniek si môže stiahnuť ktokoľvek — tlačidlo je pod mapou, vo formáte pre Facebook aj pre Instagram Story.",
      "Ak sa v jednom okrese objaví 5 a viac výbojov krátko po sebe, vzniká hlásenie o búrke a flash news.",
    ],
  },
  {
    id: "vietor",
    title: "Vietor",
    icon: Wind,
    image: imgVietor,
    imageNote: "Ukážka zobrazenia pri silných nárazoch vetra.",
    to: "/vietor",
    linkLabel: "Otvoriť mapu vetra",
    intro: "Mapa nameraných nárazov vetra zo staníc SHMÚ za poslednú hodinu.",
    steps: [
      "Každá stanica s výrazným nárazom je na mape vyznačená krúžkom — čím silnejší vietor, tým väčší a výraznejší.",
      "Rýchlosť sa uvádza v km/h, farba rozlišuje tri úrovne: nad 54, nad 72 a nad 90 km/h.",
      "Pod mapou je rebríček najsilnejších nárazov aj s okresom.",
      "Pri náraze nad 54 km/h vzniká hlásenie „Silný vietor“, nad 72 km/h aj flash news a upozornenie pre používateľov s daným alebo susedným okresom.",
      "Notifikácie o vetre si viete zapnúť či vypnúť v profile.",
      "Obrázok s prehľadom nárazov si môže stiahnuť ktokoľvek — tlačidlo je pod mapou, vo formáte pre Facebook aj pre Instagram Story.",
    ],
  },
  {
    id: "hlasenia",
    title: "Hlásenia počasia",
    icon: MapPin,
    image: imgHlasenia,
    imageNote: "Ukážka zobrazenia, keď je na mape viac hlásení z rôznych okresov.",
    to: "/hlasenia",
    linkLabel: "Otvoriť hlásenia",
    intro: "Komunitná mapa Slovenska, kde sa farebne vyznačujú nahlásené javy podľa okresov.",
    steps: [
      "Vo formulári vyberte obec (stačí začať písať, mestá ako Bratislava a Košice sú rozdelené na mestské časti), zvoľte jav a prípadne pridajte poznámku.",
      "Po odoslaní dostanete potvrdenie a hlásenie sa hneď premietne na mape.",
      "Každý jav má vlastnú farbu — búrka, dážď, krupobitie, sneženie, vietor a ďalšie.",
      "Mapu viete približovať; pri veľkom počte hlásení sa ikony zoskupujú a po kliknutí sa detail otvorí v bočnom paneli.",
      "Hlásenia sú platné 45 minút, potom automaticky zmiznú z mapy.",
      "Súhrnný obrázok mapy hlásení si môže stiahnuť ktokoľvek — tlačidlo je pod mapou, vo formáte pre Facebook aj pre Instagram Story. Hlásenia mazať môžu len administrátori.",
    ],
  },
  {
    id: "aktuality",
    title: "Aktuality a SWSkopédia",
    icon: BookOpen,
    image: imgAktuality,
    to: "/aktuality",
    linkLabel: "Otvoriť aktuality",
    intro: "Články o počasí, rozbory situácií a vzdelávacia encyklopédia poveternostných javov.",
    steps: [
      "Aktuality sú rozdelené do kategórií — filtrovať môžete kliknutím na kategóriu.",
      "V zozname vidíte len náhľad; celý článok sa otvorí po rozkliknutí.",
      "SWSkopédia vysvetľuje odborné pojmy — od superciel po tlakové výše.",
    ],
  },
  {
    id: "obloha",
    title: "Astronómia",
    icon: Moon,
    image: imgAstronomia,
    to: "/obloha",
    linkLabel: "Otvoriť astronómiu",
    intro: "Astronomické udalosti pozorovateľné z územia Slovenska.",
    steps: [
      "Východ a západ Slnka, súmraky a dĺžka dňa pre aktuálny deň.",
      "Fáza Mesiaca s grafickým znázornením, jeho východ a západ.",
      "Prehľad najbližších udalostí s presným dátumom aj rokom — spln, nov, meteorické roje, zatmenia a konjunkcie planét.",
      "Pri zatmení Slnka nájdete tabuľku pre krajské mestá: začiatok, maximum, koniec a percento zakrytia slnečného kotúča.",
    ],
  },
  {
    id: "diskusia",
    title: "Diskusia",
    icon: MessageSquare,
    image: imgDiskusia,
    to: "/diskusia",
    linkLabel: "Otvoriť diskusiu",
    intro: "Priestor na debatu o aktuálnom počasí s ostatnými priaznivcami.",
    steps: [
      "Na čítanie diskusie nepotrebujete účet, na písanie príspevkov áno.",
      "Vyberte tému a pridajte svoj príspevok do vlákna.",
      "Prosíme o slušnosť — príspevky porušujúce podmienky používania môžu byť odstránené.",
    ],
  },
  {
    id: "hladanie",
    title: "Vyhľadávanie",
    icon: Search,
    image: imgHladanie,
    to: "/hladanie",
    linkLabel: "Otvoriť vyhľadávanie",
    intro: "Jedno pole na prehľadanie celého obsahu webu.",
    steps: [
      "Nájde aktuality, predpovede, heslá zo SWSkopédie aj témy v diskusii.",
      "Diakritika nie je potrebná, stačí písať bez mäkčeňov a dĺžňov.",
      "Kliknutím na výsledok prejdete priamo na daný článok či tému.",
    ],
  },
];

const GUEST_FEATURES = [
  "Flash news a upozornenia na búrky",
  "Namerané teploty, denné maximá a minimá",
  "Mapa hlásení s okresmi a javmi",
  "Panel Astronómia dnes (Slnko, Mesiac, udalosti)",
  "Všetky mapy: radar, blesky, zrážky, vietor",
  "Aktuality, predpovede, SWSkopédia a vyhľadávanie",
  "Čítanie diskusie",
  "Sťahovanie obrázkov máp pre Facebook a Instagram Story",
];

const USER_EXTRAS = [
  "Panel „Moje počasie“ pre váš domovský okres priamo navrchu úvodu",
  "Blok obľúbených staníc s meteoúdajmi a trendom teploty",
  "Obľúbené mestá a nastavenie domovského okresu v profile",
  "Push notifikácie na telefón (búrky vo vašom aj susednom okrese)",
  "Zvonček s upozorneniami — flash news, predpovede, aktuality, hlásenia",
  "Odosielanie vlastných hlásení o počasí",
  "Písanie príspevkov a tém v diskusii",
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
  {
    icon: RefreshCw,
    title: "Aktualizácia aplikácie",
    items: [
      "Tlačidlo obnovenia v hornej lište načíta najnovšiu verziu a vymaže starú vyrovnávaciu pamäť.",
      "Ak je k dispozícii novšia verzia, aplikácia vás na ňu sama upozorní.",
      "Po kliknutí sa zobrazí prehľad noviniek v danej verzii.",
      "Použite ho, ak sa vám zobrazujú staré údaje alebo sa niečo nezobrazuje správne.",
    ],
  },
];

function NavodPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Nápoveda</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Návod na použitie</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Prehľad všetkého, čo sa dá v Severe Weather Slovakia robiť — od radaru a bleskov cez
          komunitné hlásenia až po notifikácie na telefón.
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
          <li>
            <a
              href="#vysvetlivky"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
            >
              <MapPin className="h-3.5 w-3.5" />
              Vysvetlivky k mapám
            </a>
          </li>
          <li>
            <a
              href="#prihlaseny"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
            >
              <UserCircle2 className="h-3.5 w-3.5" />
              Prihlásený vs. neprihlásený
            </a>
          </li>
        </ul>
      </nav>

      <div className="mt-10 space-y-12">
        <section id="vysvetlivky" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <MapPin className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Vysvetlivky — ako to vyzerá na mapách
            </h2>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Vzorové ukážky farieb a značiek, aby ste hneď vedeli, čo na mapách vidíte — hlásenia,
            zrážky, vietor, blesky aj teploty.
          </p>
          <div className="mt-5">
            <MapLegendGuide />
          </div>
        </section>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <s.icon className="h-5 w-5" />
              </span>
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{s.title}</h2>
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
                {s.imageNote && (
                  <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
                    {s.imageNote}
                  </figcaption>
                )}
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

        <section id="prihlaseny" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <UserCircle2 className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Prihlásený vs. neprihlásený
            </h2>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Web je otvorený — bez registrácie uvidíte všetky mapy aj dáta. Prihlásenie z neho robí
            osobný nástroj: úvodná obrazovka sa prispôsobí vášmu okresu a staniciam a upozornenia
            chodia priamo na telefón.
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card/60 p-5">
              <h3 className="text-sm font-semibold">Neprihlásený návštevník</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Úvod obsahuje: flash news → namerané teploty → mapa hlásení → Astronómia dnes.
              </p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {GUEST_FEATURES.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">
                Nevýhody: žiadne push notifikácie, nedá sa poslať hlásenie ani prispieť do diskusie
                a úvod nie je prispôsobený vašej lokalite.
              </p>
            </div>

            <div className="rounded-2xl border border-primary/40 bg-primary/5 p-5">
              <h3 className="text-sm font-semibold">Prihlásený používateľ</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Úvod obsahuje navyše: „Moje počasie“ (hore) a blok obľúbených staníc.
              </p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {USER_EXTRAS.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">
                Za čo to „stojí“: registrácia e-mailom alebo cez Google a povolenie notifikácií v
                prehliadači. Účet je zdarma a kedykoľvek sa dá odhlásiť.
              </p>
            </div>
          </div>

          <Link
            to="/auth"
            className="mt-5 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Prihlásiť sa / registrovať
          </Link>
        </section>

        <section id="ucet" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <UserCircle2 className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Účet, notifikácie a aplikácia v telefóne
            </h2>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ACCOUNT_BLOCKS.map((b) => (
              <div key={b.title} className="rounded-2xl border border-border bg-card/60 p-5">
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
        <p className="mt-2 text-muted-foreground">Napíšte nám a radi pomôžeme.</p>
        <Link
          to="/kontakt"
          className="mt-4 inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent/40"
        >
          Kontaktovať nás
        </Link>
      </div>

      <div className="mt-8 border-t border-border pt-4">
        <ViewCounter type="page" id="navod" />
      </div>
    </div>
  );
}
