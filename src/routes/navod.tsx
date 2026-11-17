import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  CloudSun,
  CloudRain,
  MapPin,
  Newspaper,
  Radar,
  RefreshCw,
  Moon,
  Thermometer,
  UserCircle2,
  Zap,
} from "lucide-react";
import imgWeather from "@/assets/navod/temperatures-sample.webp";
import imgMaps from "@/assets/navod/radar-sample.webp";
import imgCommunity from "@/assets/navod/reports-sample.webp";
import imgForecast from "@/assets/navod/forecast-sample.webp";
import imgProfile from "@/assets/navod/profile-sample.webp";
import imgNotifications from "@/assets/navod/notifications-sample.webp";
import { Button } from "@/components/ui/button";
import { ViewCounter } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

export const Route = createFileRoute("/navod")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/navod" },
      { title: "Návod na použitie — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Návod SWS pre Slovensko, Česko, Rakúsko, Poľsko a Maďarsko: mapy, zrážky, profil, upozornenia a sťahovanie obrázkov.",
      },
      { property: "og:title", content: "Návod na použitie — Severe Weather Slovakia" },
      {
        property: "og:description",
        content:
          "Mapy piatich krajín, staničné úhrny, predpovede a nastavenie okresu i upozornení v SWS.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/navod" }],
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
    id: "uvod", title: "Úvod a výber krajiny", icon: CloudSun,
    to: "/", linkLabel: "Otvoriť úvod",
    intro: "Severe Weather Slovakia zahŕňa Slovensko, Česko, Rakúsko, Poľsko a Maďarsko.",
    steps: [
      "Na úvode vyberte SK, CZ, AT, PL alebo HU. Prepínač mení prehľad počasia pre danú krajinu; domovský okres pre upozornenia si nastavujete osobitne v profile.",
      "Aktuálna najvyššia a najnižšia teplota sú nad mapou teplôt. Rekordy dňa nájdete pod ňou. Nezamieňajte aktuálnu teplotu s denným maximom či minimom.",
      "Tlačidlo Menu v hlavičke otvorí navigáciu. V nej nájdete sekcie počasia jednotlivých krajín, spoločné mapy, obsah aj komunitu.",
      "Na mapách používajte lištu Radar, Zrážky, Blesky, Vietor a Hlásenia. Odkazy v sekcii krajiny vedú k jej vlastným mapám.",
      "Flash správy upozorňujú na dianie. Nový článok alebo publikovaná predpoveď sa zobrazujú aj ako označená flash správa na 6 hodín; tlačidlom otvoríte celý obsah.",
    ],
  },
  {
    id: "moje-pocasie", title: "Moje počasie a profil", icon: UserCircle2, image: imgProfile,
    to: "/profil", linkLabel: "Otvoriť profil",
    intro: "Osobné počasie vychádza z domovského okresu uloženého vo vašom profile.",
    steps: [
      "Po prihlásení otvorte Profil. Najprv zvoľte štát, potom okres alebo región danej krajiny a nastavenie uložte. Na výber je všetkých päť krajín.",
      "Tlačidlo „Zobraziť počasie v okrese…“ otvorí okno s dostupnými údajmi pre váš okres. Poznámka pri tlačidle pripomína, že ide o lokalitu z profilu.",
      "Pridať si môžete najviac 3 obľúbené miesta. Pri každom vyberte správnu krajinu a obec.",
      "Obľúbené miesta v profile a obľúbené meteostanice označené hviezdičkou sú dve odlišné voľby.",
    ],
  },
  {
    id: "teploty", title: "Teplota vzduchu a meteostanice", icon: Thermometer, image: imgWeather,
    to: "/pocasie", linkLabel: "Otvoriť mapu teploty vzduchu SK",
    intro: "Mapy a prehľady ukazujú dostupné merania staníc v zvolenej krajine.",
    steps: [
      "Otvorte Počasie príslušnej krajiny. Na mape vyberte stanicu alebo ju nájdite v zozname; priblíženie pomáha rozlíšiť blízke stanice.",
      "Detail stanice zobrazuje dostupné údaje a históriu. Nie každá stanica poskytuje teplotu, vlhkosť, tlak, zrážky aj nárazy vetra — chýbajúca hodnota neznamená nulu.",
      "Sledujte čas merania. Obnovenie stránky nemusí znamenať novú vzorku od poskytovateľa a jednotlivé krajiny nemajú rovnakú frekvenciu meraní.",
      "Hviezdičkou si označíte obľúbené stanice. Šípka trendu pri teplote, ak je dostupná, rozlišuje rast, pokles a stabilný vývoj.",
      "Slovenská stránka obsahuje aj historické záznamy; mapa podľa jednotlivých dní je určená administrátorom.",
    ],
  },
  {
    id: "predpovede", title: "Predpovede počasia", icon: Newspaper, image: imgForecast,
    to: "/predpovede", linkLabel: "Otvoriť predpovede SWS",
    intro: "Rozlišujte redakčné predpovede tímu SWS a modelovú predpoveď pre okresy.",
    steps: [
      "V Predpovediach otvoríte text tímu SWS spolu s mapami a obrázkami. Vždy si skontrolujte dátum a obdobie platnosti.",
      "Predpoveď pre okresy nájdete v sekcii počasia danej krajiny. Vyberte okres či región a deň z trojdňového prehľadu.",
      "Modelová predpoveď je odhad budúceho vývoja, nie meranie stanice. Pri rýchlo sa meniacich búrkach ju porovnajte s radarom a bleskami.",
      "Upozornenia na nové publikované predpovede zapnete v profile.",
    ],
  },
  {
    id: "radar", title: "Radar a mapy zrážok", icon: Radar, image: imgMaps,
    to: "/radar", linkLabel: "Otvoriť radar SK",
    intro: "Radar ukazuje rozloženie a intenzitu odrazivosti; nie je to meranie úhrnu v zrážkomere.",
    steps: [
      "Vyberte radar správnej krajiny. Slovensko používa SHMÚ, Česko ČHMÚ a Maďarsko HungaroMet. Rakúsko a Poľsko sú pokryté kompozitom OPERA.",
      "Čas pri mape označuje zobrazenú snímku. Pomocou časovej osi a prehrávania sledujte pohyb zrážok, nie iba jeden záber.",
      "Farebnú intenzitu čítajte podľa legendy. Radarový signál sám osebe nezaručuje rovnaké množstvo dažďa na zemi.",
      "Zrážková mapa rozlišuje dážď a silný dážď. Prázdna mapa môže znamenať situáciu bez zrážok; pri chybe alebo starom čase merania overte dostupnosť dát.",
      "Radar Európy poskytuje širší prehľad. Slovenský radar je dostupný aj v samostatnom widgete bez bežnej navigácie.",
    ],
  },
  {
    id: "zrazky", title: "Úhrny zrážok zo staníc", icon: CloudRain,
    to: "/zrazky", linkLabel: "Otvoriť zrážky SK",
    intro: "Na slovenskej stránke Zrážky nájdete okrem radarového pohľadu aj úhrny zo zrážkomerných staníc SHMÚ.",
    steps: [
      "Prepnite na staničné úhrny a zvoľte obdobie 1, 6 alebo 24 hodín. Hodnoty sú v milimetroch.",
      "Údaj patrí ku konkrétnej stanici, nie k celému okresu. Aj blízke obce môžu mať pri prehánkach veľmi rozdielny úhrn.",
      "Po priblížení mapy pribúdajú ďalšie stanice, aby sa ich štítky navzájom neprekrývali. Kliknutím zobrazíte detail.",
      "Pred porovnávaním dvoch hodnôt si overte rovnaké obdobie aj čas dát. Radarovú intenzitu nemožno priamo porovnávať s milimetrami za 24 hodín.",
      "Pomocou dostupného tlačidla stiahnutia môžete uložiť obrázok zvoleného prehľadu.",
    ],
  },
  {
    id: "blesky", title: "Blesky a vietor", icon: Zap,
    to: "/blesky", linkLabel: "Otvoriť blesky SK",
    intro: "Samostatné mapy pomáhajú sledovať búrkovú aktivitu a silné nárazy vetra vo všetkých piatich krajinách.",
    steps: [
      "Na mape bleskov sledujte časové okno výbojov a súhrn aktívnych okresov. Zdrojom výbojov je Blitzortung.org.",
      "Automatické hlásenie búrky vzniká podľa zachytenej aktivity; nejde o predpoveď času, kedy búrka dorazí k vám.",
      "Mapa vetra vyznačuje výrazné hodnoty a obsahuje legendu intenzity. Rozlišujte priemernú rýchlosť a náraz vetra.",
      "Dostupnosť veterných údajov závisí od krajiny a zdroja. Modelový údaj nie je nameraný náraz stanice.",
      "Upozornenia na búrky aj vietor majú samostatné prepínače v profile. Ich doručenie závisí aj od lokality a tichých hodín.",
    ],
  },
  {
    id: "hlasenia", title: "Hlásenia počasia", icon: MapPin, image: imgCommunity,
    to: "/hlasenia", linkLabel: "Otvoriť hlásenia SK",
    intro: "Komunitné pozorovania a automatické hlásenia dopĺňajú merania počasia.",
    steps: [
      "Otvorte Hlásenia v sekcii správnej krajiny. Vo formulári vyhľadajte miestnu obec, vyberte pozorovaný jav a prípadne doplňte poznámku.",
      "Hlásiť možno aj bez registrácie, ale anonymné hlásenia majú prísnejšie limity a neposielajú ostatným upozornenie. Aj prihlásené hlásenia podliehajú pravidlám a obmedzeniam formulára.",
      "Rovnaký jav má vo všetkých krajinách rovnakú farbu. Automatické hlásenia SWS vznikajú z dostupných meteorologických dát.",
      "Kliknutím na značku zobrazíte miesto, jav a čas. Pri väčšom počte sa značky zoskupujú; priblížením ich rozlíšite.",
      "Hlásenia majú obmedzenú platnosť. Ich zmiznutie z mapy neznamená potvrdený koniec nebezpečenstva.",
      "Oprávnení členovia tímu môžu nevhodné hlásenia odstrániť. Hlásenie nenahrádza tiesňové volanie ani oficiálnu výstrahu.",
    ],
  },
  {
    id: "okolie", title: "Počasie SK a okolie", icon: MapPin,
    to: "/sk-a-okolie", linkLabel: "Otvoriť spoločnú mapu",
    intro: "Jedna mapa pre Slovensko, Česko, Rakúsko, Poľsko a Maďarsko.",
    steps: [
      "Zapínajte alebo vypínajte dostupné vrstvy radaru, zrážok, bleskov, vetra, hlásení a teplôt podľa toho, čo chcete porovnať.",
      "Mapu posúvajte a približujte. Pri porovnávaní cez hranice sledujte zdroj a čas údajov — merania nemusia pochádzať z rovnakej minúty.",
      "Stiahnutý obrázok rešpektuje zvolené vrstvy. Pred uložením preto vypnite údaje, ktoré na obrázku nechcete.",
    ],
  },
  {
    id: "mapa", title: "Mapová konzola", icon: Radar,
    to: "/mapa", linkLabel: "Otvoriť mapovú konzolu",
    intro: "Prehľad viacerých vrstiev počasia v jednej pracovnej mape.",
    steps: [
      "V ovládaní vrstiev si zvoľte kombináciu dostupných údajov. Panel situácie dopĺňa mapu o prehľad diania.",
      "Sledujte upozornenie na neaktuálne dáta a časy jednotlivých vrstiev. Obnova nezaručuje, že poskytovateľ už vydal novšie meranie.",
    ],
  },
  {
    id: "obrazky", title: "Sťahovanie obrázkov", icon: CloudSun,
    intro: "Mapy možno uložiť v jednotnej grafike SWS pomocou dostupných tlačidiel pri konkrétnom prehľade.",
    steps: [
      "Ak stránka ponúka výber formátu, zvoľte obrázok pre príspevok alebo zvislý Instagram Story. Nie každá mapa ponúka oba formáty.",
      "Niektoré exporty sú verejné, iné sa zobrazujú iba administrátorom, napríklad export teplôt na zahraničných stránkach.",
      "Po vygenerovaní skontrolujte čas, krajinu a zobrazené údaje. Stiahnutie súboru ho samo nezverejní na sociálnej sieti.",
    ],
  },
  {
    id: "aktuality", title: "Aktuality, SWSkopédia a komunita", icon: BookOpen,
    to: "/aktuality", linkLabel: "Otvoriť aktuality",
    intro: "Články vysvetľujú aktuálne dianie, SWSkopédia pojmy a komunitné sekcie umožňujú diskusiu.",
    steps: [
      "Kliknutím na aktualitu alebo heslo SWSkopédie otvoríte celý text. Obsah môžete zdieľať pomocou tlačidiel pri článku.",
      "Diskusia je určená na témy a odpovede, živý chat na krátku priebežnú komunikáciu. Na písanie je potrebné prihlásenie.",
      "Vyhľadávanie v hlavičke pomáha nájsť články, predpovede, encyklopedické heslá aj diskusné témy.",
    ],
  },
  {
    id: "obloha", title: "Astronómia a detský kútik", icon: Moon,
    to: "/obloha", linkLabel: "Otvoriť astronómiu",
    intro: "Pozorovanie oblohy a učenie o počasí pre malých aj veľkých.",
    steps: [
      "Astronómia zobrazuje údaje o Slnku, Mesiaci a udalostiach pozorovateľných zo Slovenska. Sledujte dátum a lokalitu výpočtu.",
      "Detský kútik obsahuje témy o počasí, obrázky a kvízy. Nájdete tu aj materiály pre učiteľky a učiteľov.",
      "Tieto vzdelávacie časti nie sú aktuálnou meteorologickou výstrahou.",
    ],
  },
  { id: "deti", title: "Počasie pre deti", icon: BookOpen, to: "/deti", linkLabel: "Otvoriť detský kútik", intro: "Objavujte dážď, búrky, vietor a ďalšie javy zrozumiteľne a hravo.", steps: ["Vyberte tému, prečítajte si vysvetlenie a overte si vedomosti v tematickom alebo spoločnom kvíze."] },
];

const GUEST_FEATURES = [
  "Verejné počasie a mapy všetkých piatich krajín",
  "Aktuality, predpovede, astronómia, SWSkopédia a detský kútik",
  "Čítanie diskusie a chatu",
  "Anonymné hlásenie s obmedzeniami formulára",
  "Verejne dostupné exporty obrázkov",
];
const USER_EXTRAS = [
  "Domovská krajina a okres, najviac 3 obľúbené miesta",
  "Osobné počasie a obľúbené meteostanice",
  "Nastavenie push upozornení a tichých hodín",
  "Hlásenia spojené s vaším účtom",
  "Písanie do diskusie a živého chatu",
];
const ACCOUNT_BLOCKS = [
  { icon: UserCircle2, title: "Účet a profil", items: [
    "Registrácia je dostupná e-mailom alebo cez Google. Pri zabudnutom hesle použite obnovu hesla na prihlasovacej stránke.",
    "Účty z pôvodného webu sa neprenášajú — vytvorte si nový účet, ak ho na tomto webe ešte nemáte.",
    "V profile nastavte krajinu, domovský okres a obľúbené miesta. Zmeny uložte.",
  ] },
  { icon: Bell, title: "Upozornenia a lokalita", items: [
    "Samostatne zapínate flash správy, predpovede, aktuality, búrky, hlásenia a vietor. Push doručovanie vyžaduje aj povolenie prehliadača.",
    "Miestne push upozornenia bežného používateľa sa riadia domovskou krajinou. Na Slovensku zahŕňajú domovský aj susedné okresy; v CZ, AT, PL a HU zvolený okres alebo región.",
    "Ak nemáte domovský okres, pri miestnom filtrovaní sa použijú obľúbené miesta danej krajiny. Pre jednoznačné nastavenie odporúčame vyplniť domovský okres.",
    "Prepínač „Búrky z celého Slovenska“ rozširuje slovenské búrkové upozornenia. Nie je to zapnutie všetkých typov javov v celej Európe.",
    "Administrátori a moderátori majú navyše výber krajín upozornení. Bežný používateľ tento výber nevidí.",
    "Redakčné aktuality a predpovede sa riadia obsahovými prepínačmi, nie domovským okresom. Zvonček na webe a push správy na zariadení sú odlišné spôsoby zobrazenia upozornení.",
  ] },
  { icon: Moon, title: "Intenzita a tiché hodiny", items: [
    "V profile môžete nastaviť čas bez push správ, napríklad od 22:00 do 7:00; vyhodnocuje sa v bratislavskom čase.",
    "Výnimka pre nebezpečné javy dovolí počas tichých hodín doručiť správy označené systémom ako závažné. Nenahrádza zapnutie príslušného typu upozornenia ani správnu lokalitu.",
    "Nejde o vlastný číselný prah vetra alebo bleskov: závažnosť určuje aplikácia podľa udalosti.",
    "Upozornenia SWS sú doplnkové. Pri ohrození sledujte aj oficiálne výstrahy a pokyny záchranných zložiek.",
  ] },
  { icon: RefreshCw, title: "Aplikácia v telefóne", items: [
    "Web môžete pridať na plochu telefónu cez ponuku prehliadača. Dostupnosť inštalácie a push správ závisí od zariadenia a prehliadača.",
    "Na iPhone či iPade môže byť pre push potrebná aplikácia pridaná na plochu. Povolenie upozornení skontrolujte aj v nastaveniach zariadenia.",
    "Pri starých údajoch skontrolujte čas merania a dostupnosť zdroja. Tlačidlo obnovenia aplikácie pomôže načítať aktuálnu verziu webu, ale nevytvorí nové merania.",
  ] },
];

function NavodPage() {
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Nápoveda</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Návod na použitie</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Prehľad všetkého, čo sa dá v Severe Weather Slovakia robiť — od radaru a bleskov cez
            komunitné hlásenia až po notifikácie na telefón, pre všetkých päť krajín.
          </p>
        </div>
        <ShareButtons
          url={shareUrl}
          title="Návod na použitie — Severe Weather Slovakia"
          variant="compact"
        />
      </header>

      <nav aria-label="Obsah návodu" className="mt-8 border-y border-border py-5">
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
              <figure className="mt-5 overflow-hidden rounded-lg border border-border bg-card/60">
                <img
                  src={s.image}
                  alt={`Ukážka webu: ${s.title}, doplnená o vymyslené vzorové údaje`}
                  width={s.image === imgProfile ? 768 : 1280}
                  height={s.image === imgProfile ? 1145 : 1030}
                  loading="lazy"
                  className="h-auto w-full"
                />
                <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
                  Ukážka nášho webu upravená pomocou AI so vzorovými údajmi — nejde o aktuálne počasie ani platnú predpoveď.
                </figcaption>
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
              <Button asChild className="mt-5"><Link to={s.to}>{s.linkLabel}</Link></Button>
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
            <div className="border-t border-border pt-5">
              <h3 className="text-sm font-semibold">Neprihlásený návštevník</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Verejné prehľady sú dostupné bez vytvorenia účtu.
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
                Bez účtu si nenastavíte osobný profil ani neprispejete do diskusie; anonymné hlásenie je dostupné.
              </p>
            </div>

            <div className="border-t border-primary/40 pt-5">
              <h3 className="text-sm font-semibold">Prihlásený používateľ</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Navyše získate osobné nastavenia lokality a upozornení.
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
          <figure className="mt-5 max-w-2xl overflow-hidden rounded-lg border border-border">
            <img src={imgNotifications} alt="Vzorové nastavenie upozornení a tichých hodín od 22:00 do 7:00" width={768} height={1145} loading="lazy" className="h-auto w-full" />
            <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Ukážka nastavení upravená pomocou AI — nejde o nastavenia vášho účtu.</figcaption>
          </figure>
          <div className="mt-5 grid gap-8 sm:grid-cols-2">
            {ACCOUNT_BLOCKS.map((b) => (
              <div key={b.title} className="border-t border-border pt-5">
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

      <div className="mt-12 rounded-lg border border-border bg-card/60 p-6 text-sm">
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

      <div className="mt-6">
        <ShareButtons url={shareUrl} title="Návod na použitie — Severe Weather Slovakia" variant="default" />
      </div>
    </div>
  );
}
