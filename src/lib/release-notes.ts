/**
 * Novinky pre návštevníkov. Raz denne ráno z nich vznikne aktualita „Čo je nové na webe“
 * (release-notes.server.ts). Zápis je súčasťou kódu, takže sa oznámi až po nasadení.
 *
 * Patrí sem len to, čo vidí bežný používateľ. Nepatria sem zmeny pre administrátorov
 * a moderátorov ani úpravy na pozadí. `id` sa po nasadení nesmie meniť – podľa neho vieme,
 * čo už bolo oznámené, a kreslí sa podľa neho obrázok článku. Staré zápisy preto nemaž.
 */
export type ReleaseNote = {
  /** jedinečné, napr. „2026-12-27-obdobie-hlaseni“ */
  id: string;
  /** časť webu: Hlásenia, Mapy, Upozornenia… */
  area: string;
  /** krátky názov na obrázok, najviac 32 znakov */
  title: string;
  /** jedna až dve vety zrozumiteľné každému */
  text: string;
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    id: "2027-01-02-uhrn-zrazok-24h",
    area: "Zrážky",
    title: "Úhrn zrážok za 24 hodín",
    text: "Nová mapa v Zrážkach farebne ukazuje úhrn dažďa aj snehu z radaru a zrážkomerov. Môžeš posúvať čas, kliknutím zistiť úhrn na mieste a stiahnuť obrázok alebo video.",
  },
  {
    id: "2027-01-02-pribeh-hodiny",
    area: "Príbehy",
    title: "Príbeh hodinu po hodine",
    text: "Vyber si v príbehu svoju stanicu a ťahaním po grafe zistíš, čo namerala v ktorú hodinu. Hodiny pribudli aj v grafe pod mapou.",
  },
  {
    id: "2027-01-02-pribeh-vetra-okresy",
    area: "Príbehy",
    title: "Príbeh vetra bez dier",
    text: "V príbehoch o vetre sú vyfarbené aj okresy bez meteostanice, podľa staníc v okolí. Pribudla aj farba pre vietor od 40 km/h.",
  },
  {
    id: "2027-01-02-aktuality-na-uvode",
    area: "Úvod",
    title: "Aktuality na úvode",
    text: "Na úvodnej stránke nad rekordmi dňa vidíš tri najnovšie aktuality. Ťuknutím sa otvorí celý článok.",
  },
  {
    id: "2027-01-02-tabulka-snehu",
    area: "Hlásenia",
    title: "Tabuľka snehu ako obrázok",
    text: "V hláseniach snehu od ľudí si môžeš stiahnuť aj tabuľku okresov podľa nadmorskej výšky, pre Facebook aj Instagram Story. Tlačidlo je pod tabuľkou.",
  },
  {
    id: "2027-01-02-akcie-pod-mapou",
    area: "Mapy",
    title: "Prehľadnejšie mapy",
    text: "Tlačidlá na stiahnutie obrázka nájdeš na všetkých mapách pod mapou. Kde je ich viac, napríklad pri vetre, vyberieš si z ponuky „Vykonať akciu“.",
  },
  {
    id: "2027-01-02-vietor-dnes",
    area: "Vietor",
    title: "Najsilnejší vietor dňa",
    text: "Na stránke Vietor hneď nad mapou vidíš najsilnejší náraz dnešného dňa a zvlášť najsilnejší náraz mimo horských staníc.",
  },
  {
    id: "2027-01-01-denna-mapa-vetra",
    area: "Vietor",
    title: "Presnejšie denné maximá vetra",
    text: "Obrázok s dennými maximami vetra sa teraz skladá zo všetkých minútových meraní dňa. Jeho príprava preto môže trvať asi pol minúty, priebeh vidíš pod tlačidlami.",
  },
  {
    id: "2027-01-01-rekord-vetra",
    area: "Vietor",
    title: "Presnejší rekord vetra",
    text: "Najsilnejší náraz dňa na úvodnej stránke sa teraz berie z minútových meraní, takže mu neunikne ani krátka špička.",
  },
  {
    id: "2027-01-01-pribehy",
    area: "Príbehy",
    title: "Príbehy počasia",
    text: "Po výraznom vetre, búrkach, zrážkach alebo zmene teplôt si môžeš v menu v časti Príbehy počasia prehrať na mape, ako to išlo za sebou, a pozrieť si, aké to bolo na tvojej najbližšej stanici.",
  },
  {
    id: "2027-01-01-pozadie-map",
    area: "Mapy",
    title: "Mapy majú nové pozadie",
    text: "Mapy už nie sú v ráme s modrým pozadím. Okolo Slovenska teraz vidno susedné štáty s názvami, takže hneď vieš, odkiaľ počasie prichádza.",
  },
  {
    id: "2027-01-01-vietor-teraz",
    area: "Vietor",
    title: "Silný vietor hneď na úvode",
    text: "Keď silný vietor zasiahne viac okresov, na úvodnej stránke sa sama objaví správa, kde fúka najviac. Hodnoty sa priebežne obnovujú a správa zmizne, keď vietor zoslabne.",
  },
  {
    id: "2026-12-31-poloha-miest",
    area: "Predpovede",
    title: "Presnejšia predpoveď pre mestá",
    text: "Predpoveď pre okresné mestá sa počítala z bodov, ktoré pri horách ležali aj stovky metrov nad mestom. Teraz sa berie priamo z miesta, kde mesto leží, takže teploty by mali sedieť lepšie.",
  },
  {
    id: "2026-12-31-presnejsie-okresy",
    area: "Zrážky",
    title: "Presnejšia sila aj druh zrážok",
    text: "Mapa zrážok niektoré okresy ukazovala silnejšie, než v nich naozaj pršalo, a občas hlásila sneh pri teplote na dážď. Farba teraz lepšie zodpovedá zrážkomerom a pri snežení rozhoduje aj nameraná teplota.",
  },
  {
    id: "2026-12-31-slabe-zrazky",
    area: "Zrážky",
    title: "Na mape už aj slabé zrážky",
    text: "Mapa zrážok doteraz ukazovala len mierne a výdatné zrážky, takže slabší dážď či sneženie na nej chýbali. Teraz ich uvidíš tiež a okres sa zafarbí podľa toho, čo v ňom prevažuje.",
  },
  {
    id: "2026-12-31-spolahlivy-radar",
    area: "Radar",
    title: "Spoľahlivejšie načítanie radaru",
    text: "Keď sa radar alebo mapa zrážok na chvíľu nenačíta, web to skúsi znova sám a stránku už nemusíš obnovovať. Hlásenie o výpadku sa ukáže, až keď údaje naozaj chýbajú.",
  },
  {
    id: "2026-12-31-farby-radaru",
    area: "Radar",
    title: "Radar v známych farbách",
    text: "Radar má teraz farby podľa stupnice, ktorú poznáš z webu SHMÚ: od modrej cez zelenú, žltú a červenú až po fialovú. Rovnaké farby majú aj legenda, obrázky a videá na stiahnutie.",
  },
  {
    id: "2026-12-30-videa-v-aktualitach",
    area: "Aktuality",
    title: "Videá v aktualitách",
    text: "V aktualitách odteraz nájdeš aj videá, ktoré si prehráš priamo v článku. Články bez fotky majú obrázok s nadpisom a krátkym popisom, takže hneď vidíš, o čom sú.",
  },
  {
    id: "2026-12-30-presnejsie-maxima",
    area: "Predpoveď",
    title: "Presnejšie denné teploty",
    text: "Model ICON-EU dával na Slovensku cez deň nižšie teploty, než sa naozaj namerali. Najvyššiu dennú teplotu preto skúšobne upravujeme: pri slnečnom počasí o 2 °C a pri zamračenom o 1 °C vyššie.",
  },
  {
    id: "2026-12-29-tablet-na-sirku",
    area: "Aplikácia",
    title: "Aplikácia aj na šírku",
    text: "Nainštalovaná aplikácia SWS sa už otočí spolu s tabletom alebo telefónom a využije celú obrazovku. Mapy tak uvidíš väčšie.",
  },
  {
    id: "2026-12-29-spolahlivost-uctu",
    area: "Účet",
    title: "Istejšie prihlásenie a hľadanie",
    text: "Pri prihlásení, diskusii aj zapínaní upozornení ti web zrozumiteľne povie, čo sa nepodarilo. Vyhľadávanie zvládne aj viac slov naraz a meno, ktoré uvidia ostatní, si nový používateľ zvolí sám.",
  },
  {
    id: "2026-12-29-rocne-statistiky",
    area: "Štatistiky",
    title: "Ročné štatistiky staníc",
    text: "Vyber si slovenskú meteostanicu a uvidíš jej teploty, zrážky a slnečný svit za celý rok. Porovnáš ich s minulým rokom alebo s inou stanicou a graf si stiahneš ako obrázok.",
  },
  {
    id: "2026-12-29-zoznam-obci",
    area: "Predpovede",
    title: "Čistejší zoznam obcí",
    text: "Pri hľadaní obce sa už neponúkajú položky, ktoré obcami neboli, napríklad Dekanát Bytča. Kto mal takú uloženú, dostane predpoveď pre skutočnú obec.",
  },
  {
    id: "2026-12-29-archiv-kalendar",
    area: "Štatistiky",
    title: "Archív počasia s mapou dňa",
    text: "Archív počasia je teraz kalendár so zvýraznenými výraznými dňami. Ťukni na ktorýkoľvek deň a uvidíš mapu nameraných teplôt, od 28. decembra aj zrážok a vetra.",
  },
  {
    id: "2026-12-29-teploty-obci",
    area: "Predpovede",
    title: "Presnejšie teploty pre obce",
    text: "Predpoveď pre obec už berieme priamo z miesta, kde obec leží, a teplotu prepočítame na jej skutočnú nadmorskú výšku. Najviac to spresní obce v horách a v hlbokých dolinách.",
  },
  {
    id: "2026-12-29-prehladnejsie-predpovede",
    area: "Predpovede",
    title: "Prehľadnejšie predpovede",
    text: "Tlačidlo Predpovede ti otvorí rovno počasie pre tvoju obec alebo okres. Predpoveď pre celé Slovensko a mapy nájdeš na vlastných kartách, porovnanie modelov je zbalené dole pre náročných.",
  },
  {
    id: "2026-12-29-graf-okresu",
    area: "Predpovede",
    title: "Prehľadnejší graf počasia",
    text: "V hodinovej predpovedi okresu majú teplota, zrážky a nárazy vetra vlastný graf. Pri zrážkach farba ukáže, či pôjde o dážď, sneh alebo mrznúci dážď.",
  },
  {
    id: "2026-12-29-obec-v-profile",
    area: "Profil",
    title: "Moja obec v profile",
    text: "V profile si môžeš k okresu pridať aj obec. Na úvodnej stránke potom uvidíš predpoveď priamo pre ňu na každom zariadení, kde sa prihlásiš.",
  },
  {
    id: "2026-12-29-predpoved-pre-obec",
    area: "Predpovede",
    title: "Predpoveď pre tvoju obec",
    text: "Napíš názov svojej obce a uvidíš teplotu, zrážky, sneh a vietor hodinu po hodine priamo pre ňu, aj s textom a grafom. Prepínať môžeš medzi modelmi ICON-EU a ALADIN.",
  },
  {
    id: "2026-12-29-rychlejsie-nacitanie",
    area: "Web",
    title: "Rýchlejšie prvé otvorenie",
    text: "Pri prvom otvorení stránky sa na mobile stiahne asi o tretinu menej kódu a obrázkov. Pomôže to najmä pri slabšom signáli.",
  },
  {
    id: "2026-12-29-zmena-za-hodinu",
    area: "Mapy",
    title: "Čerstvejšia zmena za hodinu",
    text: "Zmena teploty a tlaku za poslednú hodinu sa znova počíta z najnovších meraní. Predtým mohla meškať aj vyše pol hodiny.",
  },
  {
    id: "2026-12-29-blesky-velka-burka",
    area: "Blesky",
    title: "Blesky aj pri veľkej búrke",
    text: "Mapa bleskov zobrazí všetky výboje aj pri mimoriadne silnej búrke. Predtým mohli pri veľkom počte chýbať tie najnovšie.",
  },
  {
    id: "2026-12-29-rekordy-stanic",
    area: "Stanice",
    title: "Opravené rekordy staníc",
    text: "Najsilnejší náraz vetra na stanici sa odteraz pamätá natrvalo. Doteraz sa počítal len z posledných dvoch dní.",
  },
  {
    id: "2026-12-29-neoverene-teploty",
    area: "Stanice",
    title: "Neoverené rekordné teploty",
    text: "Teploty, ktoré prekonávajú úradný rekord Slovenska, sú označené ako neoverené. Osamelé skoky senzora sa do denných extrémov nerátajú.",
  },
  {
    id: "2026-12-29-cas-merania",
    area: "Mapy",
    title: "Čas posledného merania",
    text: "Pri mapách teploty, vetra, tlaku a staničných zrážok vidíš, z kedy je posledné meranie staníc.",
  },
  {
    id: "2026-12-29-porovnanie-okresu",
    area: "Predpovede",
    title: "Dnes, včera a priemer",
    text: "Pod predpoveďou okresu nájdeš namerané hodnoty za dnešok a včerajšok a priemer posledných 30 dní.",
  },
  {
    id: "2026-12-29-meno-v-hlaseni",
    area: "Hlásenia",
    title: "Meno z tvojho profilu",
    text: "Hlásenie prihláseného používateľa sa vždy podpíše menom z profilu, aby sa nikto nemohol vydávať za iného.",
  },
  {
    id: "2026-12-28-blesky-cely-den",
    area: "Blesky",
    title: "Blesky dnes za celý deň",
    text: "Počet bleskov v rekordoch dňa na úvodnej stránke bude počítať celý deň. Doteraz zahŕňal len posledné tri hodiny.",
  },
  {
    id: "2026-12-28-nadpis-predpovede",
    area: "Predpovede",
    title: "Rovnaký nadpis predpovede",
    text: "Keď opravíme nadpis predpovede, na úvodnej stránke sa zmení všade naraz. Predtým mohol v správach Flash news ostať starý.",
  },
  {
    id: "2026-12-28-grafy-stanic",
    area: "Stanice",
    title: "Podrobnejšie grafy staníc",
    text: "Grafy teploty a vetra na staniciach budú mať znova údaje každých 10 minút, nielen raz za hodinu. Celý deň sa takto zaplní postupne.",
  },
  {
    id: "2026-12-27-obdobie-hlaseni",
    area: "Hlásenia",
    title: "Hlásenia za 3, 6 a 12 hodín",
    text: "Okrem aktuálnych hlásení si teraz pozrieš aj hlásenia za posledné 3, 6 alebo 12 hodín. Prepínač je hore na stránke Hlásenia.",
  },
  {
    id: "2026-12-27-palec",
    area: "Hlásenia",
    title: "Palec hore alebo dole",
    text: "Pri hlásení môžeš dať palec hore alebo dole. Pomôžeš tak overiť, či hlásenie naozaj sedí.",
  },
  {
    id: "2026-12-27-mrholenie",
    area: "Hlásenia",
    title: "Nahlásenie mrholenia",
    text: "Pribudla možnosť nahlásiť mrholenie.",
  },
  {
    id: "2026-12-27-poladovica",
    area: "Upozornenia",
    title: "Automatické riziko poľadovice",
    text: "Keď niekto v mraze nahlási mrholenie alebo dážď, jeho okres automaticky dostane upozornenie na riziko poľadovice. Platí tri hodiny od posledného hlásenia.",
  },
  {
    id: "2026-12-27-zoznam-okresov",
    area: "Upozornenia",
    title: "Prehľadnejší zoznam okresov",
    text: "Zoznam okresov v upozorneniach SWS je na mobile prehľadnejší.",
  },
  {
    id: "2026-12-27-farebna-plocha",
    area: "Mapy",
    title: "Farebná plocha aj pre okolie",
    text: "Farebná plocha na mapách teploty a vetra funguje aj v zobrazení Slovensko a okolie, a to aj na obrázkoch na stiahnutie.",
  },
  {
    id: "2026-12-27-napoveda",
    area: "Nápoveda",
    title: "Nápoveda ku každej stránke",
    text: "Otáznik v hlavičke vysvetlí stránku, na ktorej práve si. Prepracovali sme aj celý návod.",
  },
  {
    id: "2026-12-27-deti",
    area: "Pre deti",
    title: "Ako sa meria počasie",
    text: "Nová téma o tom, ako sa meria počasie, druhy oblakov, nové ilustrácie a lepšie kvízy.",
  },
];

/** Najviac toľko noviniek je na obrázku menovite, zvyšok ako počet. */
export const RELEASE_IMAGE_ITEMS = 4;

/** Adresa obrázka článku; kreslí ho /api/public/og/novinky. */
export function releaseImageUrl(day: string, notes: ReleaseNote[]): string {
  // z každej časti webu najprv jedna novinka, aby obrázok ukázal, čoho všetkého sa týkajú
  const seen = new Set<string>();
  const first = notes.filter((n) => !seen.has(n.area) && seen.add(n.area));
  const picked = [...first, ...notes.filter((n) => !first.includes(n))].slice(
    0,
    RELEASE_IMAGE_ITEMS,
  );
  const more = notes.length - picked.length;
  return `https://swsko.sk/api/public/og/novinky/${day}.jpg?n=${picked.map((n) => n.id).join(",")}${more ? `&more=${more}` : ""}`;
}
