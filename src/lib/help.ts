import { hasHelp } from "@/lib/has-help";

/**
 * Nápoveda k stránkam. Jediný zdroj textov pre otáznik v hlavičke aj pre stránku /navod,
 * aby sa nerozišli. `id` je zároveň kotva v návode (/navod#radar).
 */
export type HelpTip = {
  title: string;
  text: string;
  /** platí len pre slovenskú stránku (inde ovládací prvok chýba) */
  skOnly?: boolean;
};

export type HelpGroup = "zaklady" | "mapy" | "predpovede" | "statistiky" | "viac";

export type HelpTopic = {
  id: string;
  group: HelpGroup;
  title: string;
  /** na čo stránka slúži – jedna veta */
  what: string;
  /** odkaz „Otvoriť“ v návode */
  to: string;
  tips: HelpTip[];
};

export const HELP_GROUPS: { id: HelpGroup; title: string }[] = [
  { id: "zaklady", title: "Základy" },
  { id: "mapy", title: "Mapy – čo sa deje práve teraz" },
  { id: "predpovede", title: "Predpovede" },
  { id: "statistiky", title: "Štatistiky" },
  { id: "viac", title: "Ďalšie stránky" },
];

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "web",
    group: "zaklady",
    title: "Ako sa vyznať na webe",
    what: "Hlavička je na každej stránke rovnaká, takže všetko nájdeš stále na tom istom mieste.",
    to: "/",
    tips: [
      { title: "Menu", text: "Tlačidlo vľavo hore otvorí všetky stránky webu." },
      { title: "Pás máp", text: "Mapy máš hneď pod hlavičkou, každú na jedno ťuknutie." },
      {
        title: "Krajina",
        text: "Skratka SK pri logu prepne web na Česko, Rakúsko, Poľsko alebo Maďarsko.",
      },
      { title: "Lupa", text: "Vyhľadáš článok, pojem alebo stránku." },
      { title: "Otáznik", text: "Vysvetlí ti stránku, na ktorej práve si." },
    ],
  },
  {
    id: "uvod",
    group: "zaklady",
    title: "Úvodná stránka",
    what: "Rýchly prehľad: počasie v tvojom okrese a čo sa práve deje.",
    to: "/",
    tips: [
      {
        title: "Tvoj okres",
        text: "Teplota teraz, zajtra a pozajtra. Okres vyberieš alebo zmeníš priamo v karte.",
        skOnly: true,
      },
      {
        title: "Upozornenia SWS",
        text: "Mapa okresov, kde niečo hrozí. Ukáže sa, len keď je upozornenie v platnosti.",
        skOnly: true,
      },
      {
        title: "Mapa teploty",
        text: "Farba ukazuje, kde je teplejšie a kde chladnejšie. Čísla sú namerané na staniciach.",
      },
      {
        title: "Rekordy dňa",
        text: "Najvyššia a najnižšia teplota a najsilnejší náraz vetra od polnoci.",
      },
      {
        title: "Aktuálne hlásenia",
        text: "Čo sa dialo za posledných 45 minút. Ťukni na ikonu na mape a uvidíš podrobnosti.",
      },
    ],
  },
  {
    id: "tu-a-teraz",
    group: "zaklady",
    title: "Tu a teraz",
    what: "Počasie presne tam, kde práve stojíš.",
    to: "/tu-a-teraz",
    tips: [
      {
        title: "Povoľ polohu",
        text: "Ťukni na „Tu a teraz“ a v okne prehliadača polohu povoľ. Nikam ju neukladáme.",
      },
      { title: "Čo uvidíš", text: "Teplotu, vietor a čo sa deje v tvojom okolí." },
      {
        title: "Nejde to?",
        text: "Skontroluj, či má prehliadač v nastaveniach telefónu povolenú polohu.",
      },
    ],
  },
  {
    id: "ucet",
    group: "zaklady",
    title: "Registrácia a prihlásenie",
    what: "Účet je zadarmo. Potrebuješ ho na upozornenia do telefónu a písanie do diskusie.",
    to: "/auth",
    tips: [
      {
        title: "Nový účet",
        text: "Vyber Registrácia a zadaj e-mail s heslom, alebo použi Google.",
      },
      { title: "Zabudnuté heslo", text: "Pri prihlásení si ho dáš poslať na e-mail nanovo." },
      {
        title: "Bez účtu",
        text: "Mapy, predpovede aj články čítaš voľne a počasie môžeš hlásiť aj bez prihlásenia.",
      },
    ],
  },
  {
    id: "profil",
    group: "zaklady",
    title: "Profil",
    what: "Tu si nastavíš svoj okres, upozornenia a vzhľad webu.",
    to: "/profil",
    tips: [
      {
        title: "Moje miesta",
        text: "Okres bydliska a najviac 3 obľúbené mestá. Podľa nich ti chodia upozornenia.",
      },
      {
        title: "Upozornenia",
        text: "Každý druh zapneš alebo vypneš zvlášť. Tlačidlom na test overíš, či ti chodia.",
      },
      { title: "Tiché hodiny", text: "V zvolenom čase telefón nezazvoní, napríklad 22:00–7:00." },
      { title: "Ulož zmeny", text: "Po každej úprave ťukni na Uložiť zmeny, inak sa nič nezmení." },
    ],
  },

  {
    id: "radar",
    group: "mapy",
    title: "Radar",
    what: "Kde práve prší alebo sneží a kam sa zrážky posúvajú.",
    to: "/radar",
    tips: [
      {
        title: "Pusti si animáciu",
        text: "Tlačidlo pod mapou prehrá posledný vývoj. Vidíš, či zrážky idú k tebe.",
      },
      {
        title: "Farby",
        text: "Modrá je slabý dážď, zelená silný, žltá a červená lejak. Celá stupnica je pod mapou.",
      },
      {
        title: "CAPPI alebo Maximum",
        text: "CAPPI ukazuje zrážky vo výške 2 km, teda bližšie k zemi. Maximum najsilnejšie v celej výške.",
        skOnly: true,
      },
      {
        title: "Radar nie je zrážkomer",
        text: "Časť zrážok sa môže cestou k zemi vypariť. Koľko naozaj spadlo, nájdeš v Zrážkach.",
      },
    ],
  },
  {
    id: "radar-europa",
    group: "mapy",
    title: "Radar Európy",
    what: "Zrážky nad celou Európou. Hodí sa, keď chceš vidieť, čo k nám prichádza.",
    to: "/radar-europa",
    tips: [
      { title: "Rozsah", text: "Nad mapou prepneš Slovensko, okolie alebo celú Európu." },
      { title: "Tlak", text: "Okrem radaru si zobrazíš aj rozloženie tlaku vzduchu." },
      { title: "Animácia", text: "Prehrávanie a posuvník nájdeš pod mapou." },
    ],
  },
  {
    id: "druzica",
    group: "mapy",
    title: "Družica",
    what: "Oblačnosť z družice Meteosat. Nová snímka je približne každých 10 minút.",
    to: "/druzica",
    tips: [
      {
        title: "Vyber si pohľad",
        text: "Farebný je najbližšie tomu, čo vidí oko. Ďalšie pohľady zvýraznia vysokú oblačnosť a búrky.",
      },
      { title: "Animácia", text: "Prehraj si posledný vývoj a uvidíš, kam oblaky postupujú." },
      {
        title: "Deň a noc",
        text: "V noci farebný pohľad ukazuje oblačnosť a svetlá miest, nie skutočné farby.",
      },
    ],
  },
  {
    id: "teplota",
    group: "mapy",
    title: "Teplota",
    what: "Koľko je práve teraz vonku podľa meteorologických staníc.",
    to: "/pocasie",
    tips: [
      { title: "Číslo na mape", text: "Je to nameraná teplota. Farba medzi stanicami je odhad." },
      {
        title: "Zmena za hodinu",
        text: "Prepni pohľad a uvidíš, kde sa otepľuje a kde ochladzuje.",
        skOnly: true,
      },
      { title: "Hodnoty", text: "Ťuknutím čísla na mape skryješ alebo zobrazíš." },
      { title: "Všetky stanice", text: "Pod mapou nájdeš zoznam meraní." },
    ],
  },
  {
    id: "zrazky",
    group: "mapy",
    title: "Zrážky",
    what: "Koľko už napršalo alebo nasnežilo. Kde prší práve teraz, ukazuje Radar.",
    to: "/zrazky",
    tips: [
      {
        title: "Radar alebo stanice",
        text: "Radar je odhad pre každé miesto, stanice sú presne namerané úhrny.",
        skOnly: true,
      },
      { title: "Obdobie", text: "Vyberieš si od 1 hodiny až po 48 hodín.", skOnly: true },
      {
        title: "Úhrn 24 h",
        text: "Farebná mapa z radaru a zrážkomerov. Posúvaním času vidíš, ako zrážky pribúdali, a dá sa stiahnuť obrázok aj video.",
        skOnly: true,
      },
      { title: "Čo je 1 mm", text: "Jeden liter vody na meter štvorcový." },
      {
        title: "Prázdne miesto nie je nula",
        text: "Nie každá stanica meria zrážky. Ak hodnota chýba, údaj nemáme.",
      },
    ],
  },
  {
    id: "vietor",
    group: "mapy",
    title: "Vietor",
    what: "Ako silno fúka a odkiaľ.",
    to: "/vietor",
    tips: [
      { title: "Číslo a šípka", text: "Číslo je náraz v km/h, šípka ukazuje, kam vietor fúka." },
      {
        title: "Nárazy alebo smer",
        text: "Pohľad prepneš tlačidlami nad mapou.",
        skOnly: true,
      },
      {
        title: "Kedy spozornieť",
        text: "Nad 72 km/h posielame upozornenie. Nad 90 km/h už vietor láme stromy a poškodzuje strechy.",
      },
    ],
  },
  {
    id: "tlak",
    group: "mapy",
    title: "Tlak",
    what: "Tlak vzduchu prepočítaný na hladinu mora, aby sa dali miesta porovnať.",
    to: "/tlak",
    tips: [
      {
        title: "Zmena za hodinu",
        text: "Klesajúci tlak často znamená zhoršenie počasia, stúpajúci upokojenie.",
      },
      { title: "Farby", text: "Modrá je nižší tlak, žltá a oranžová vyšší." },
      {
        title: "Prečo chýbajú horské stanice",
        text: "Pri vysokých horách by bol prepočet na hladinu mora nepresný.",
      },
    ],
  },
  {
    id: "blesky",
    group: "mapy",
    title: "Blesky",
    what: "Kde sa práve blýska. Výboje za posledných 15 minút.",
    to: "/blesky",
    tips: [
      { title: "Žlté miesta", text: "Tam je búrka. Čím viac výbojov, tým je aktívnejšia." },
      { title: "Animácia", text: "Prehraj si vývoj a uvidíš, kam búrka postupuje." },
      {
        title: "Kedy ísť dovnútra",
        text: "Keď počuješ hrom, si v dosahu blesku. Choď do budovy alebo do auta.",
      },
      {
        title: "Prázdna mapa",
        text: "Znamená, že nikde nablízku nezachytávame búrku. V zime je to bežné.",
      },
    ],
  },
  {
    id: "hlasenia",
    group: "mapy",
    title: "Hlásenia",
    what: "Čo ľudia vidia vonku práve teraz. Hlásenie je na mape 45 minút.",
    to: "/hlasenia",
    tips: [
      {
        title: "Pridaj svoje",
        text: "Ťukni na + alebo Pridať hlásenie a vyber obec a jav. Poznámku či fotku pridať môžeš, ale nemusíš.",
      },
      { title: "Číslo pri ikone", text: "Koľko hlásení je blízko seba." },
      {
        title: "Len od ľudí",
        text: "Skryje automatické hlásenia zo staníc, radaru a detekcie bleskov.",
      },
      { title: "Fotky", text: "Zábery, ktoré ľudia pridali k hláseniam." },
      {
        title: "Palec hore a dole",
        text: "Daj vedieť, či hlásenie sedí. Ak dostane veľa palcov dole, náš tím ho preverí. Nemusíš byť prihlásený.",
      },
      {
        title: "Nie je to tiesňová linka",
        text: "Ak je niekto v ohrození, volaj 112.",
      },
    ],
  },
  {
    id: "sneh",
    group: "mapy",
    title: "Sneh",
    what: "Koľko snehu je na zemi podľa SHMÚ a podľa hlásení ľudí.",
    to: "/hlasenia?zobrazit=sneh",
    tips: [
      { title: "Údaje SHMÚ", text: "Merania profesionálov z meteorologických staníc." },
      { title: "Hlásenia ľudí", text: "Výška snehu, ktorú poslali návštevníci webu." },
      {
        title: "Ako zmerať sneh",
        text: "Pravítkom na rovnom mieste, kde nefúka. Zmeraj viackrát a pošli priemer v cm.",
      },
    ],
  },

  {
    id: "predpovede",
    group: "predpovede",
    title: "Predpoveď pre Slovensko",
    what: "Text a mapy, ktoré pre celé Slovensko píšu ľudia z nášho tímu.",
    to: "/predpovede",
    tips: [
      {
        title: "Na ktorý deň platí",
        text: "Dátum je v nadpise. Najnovšia predpoveď je vždy hore.",
      },
      {
        title: "Ktorú predpoveď otvoriť",
        text: "Celé Slovensko nájdeš tu, svoje miesto na karte Moja obec, dážď hodinu po hodine na karte Mapy.",
      },
      {
        title: "Predpoveď je odhad",
        text: "Pri búrkach ju vždy porovnaj s radarom a bleskami.",
      },
    ],
  },
  {
    id: "okres",
    group: "predpovede",
    title: "Moja obec",
    what: "Predpoveď pre tvoju obec alebo okres. Počítajú ju modely, meteorológ ju neupravuje.",
    to: "/predpoved-okresy",
    tips: [
      { title: "Vyber miesto", text: "Napíš obec alebo okres, alebo použi svoju polohu." },
      { title: "Ťukni na deň", text: "Rozbalia sa podrobnosti: zrážky, sneh, búrky aj vietor." },
      {
        title: "Zhoda modelov",
        text: "Porovnanie modelov otvoríš dole v časti Pre náročných. Keď sa zhodujú, predpoveď je istejšia.",
      },
      { title: "Hodina po hodine", text: "Pás hodín potiahni do strany." },
    ],
  },
  {
    id: "mapy-modelov",
    group: "predpovede",
    title: "Mapy predpovede",
    what: "Predpoveď na mape. ALADIN je podrobnejší a vidí 3 dni, ICON-EU až 5 dní.",
    to: "/model-aladin",
    tips: [
      {
        title: "Vyber si mapu",
        text: "Teplota, zrážky, sneh, vietor, búrky alebo simulovaný radar.",
      },
      { title: "Posuň si čas", text: "Posuvníkom pod mapou prechádzaš hodinu po hodine." },
      {
        title: "Beh modelu",
        text: "Čas, kedy sa predpoveď počítala. Novší beh býva presnejší.",
      },
      {
        title: "CAPE",
        text: "Energia pre búrky. Vysoká hodnota znamená, že ak búrka vznikne, môže byť silná.",
      },
    ],
  },
  {
    id: "vyskove-mapy",
    group: "predpovede",
    title: "Výškové mapy",
    what: "Teplota a tlak vo výškach nad Európou. Pre tých, čo chcú ísť do hĺbky.",
    to: "/vyskove-mapy",
    tips: [
      { title: "Výška", text: "850 hPa je asi 1,5 km nad zemou, 700 hPa 3 km a 500 hPa 5,5 km." },
      {
        title: "Čo hľadať",
        text: "Fialová a modrá je studený vzduch, žltá a červená teplý.",
      },
      { title: "Model", text: "Prepínaj GFS, ECMWF a ICON a porovnaj, či sa zhodujú." },
      {
        title: "Čiary",
        text: "Izobary spájajú miesta s rovnakým tlakom. Husté čiary = silný vietor.",
      },
    ],
  },

  {
    id: "odchylky",
    group: "statistiky",
    title: "Odchýlky od normálu",
    what: "Či bolo teplejšie, chladnejšie, suchšie alebo vlhkejšie ako zvyčajne.",
    to: "/odchylky",
    tips: [
      { title: "Čo je normál", text: "Priemer z rokov 1991–2020 pre to isté obdobie roka." },
      { title: "Obdobie", text: "Vyberieš si 7 dní, 30 dní alebo celý mesiac." },
      {
        title: "Ako čítať zrážky",
        text: "100 % je bežné množstvo, 50 % polovica a 200 % dvojnásobok.",
      },
    ],
  },
  {
    id: "uspesnost",
    group: "statistiky",
    title: "Úspešnosť predpovedí",
    what: "Večer si odložíme predpoveď na zajtra a na druhý deň ju porovnáme so skutočnosťou.",
    to: "/uspesnost",
    tips: [
      {
        title: "Teplota",
        text: "Za dobrú berieme predpoveď, ktorá sa líšila najviac o 2 °C.",
      },
      {
        title: "Bude pršať?",
        text: "Ako často sme správne určili, či bude pršať alebo ostane sucho.",
      },
      { title: "Deň po dni", text: "V zozname vidíš, ako vyšiel každý deň zvlášť." },
    ],
  },
  {
    id: "pribehy",
    group: "statistiky",
    title: "Príbehy počasia",
    what: "Ako išla výrazná udalosť za sebou: vietor, búrky, zrážky alebo teploty.",
    to: "/pribehy",
    tips: [
      {
        title: "Prehraj si to",
        text: "Stlač prehrávanie, alebo potiahni prstom po stĺpcoch pod mapou.",
      },
      { title: "Skoč na udalosť", text: "Ťukni na udalosť v zozname a mapa ukáže ten čas." },
      { title: "Tvoje okolie", text: "Dole si vyber stanicu alebo okres a uvidíš priebeh u teba." },
    ],
  },
  {
    id: "archiv",
    group: "statistiky",
    title: "Archív počasia",
    what: "Kalendár s nameraným počasím za každý deň a mapou dňa.",
    to: "/archiv",
    tips: [
      { title: "Otvor si deň", text: "Ťukni na dátum a uvidíš mapu, namerané hodnoty a hlásenia." },
      { title: "Ikony", text: "Ukazujú, čím bol deň výrazný: vietor, mráz, sneženie či búrky." },
    ],
  },
  {
    id: "rocne-statistiky",
    group: "statistiky",
    title: "Ročné štatistiky",
    what: "Aký bol rok na tvojej meteostanici.",
    to: "/rocne-statistiky",
    tips: [
      { title: "Vyber si stanicu", text: "Nabudúce sa ti otvorí rovno tá, ktorú si pozeral." },
      {
        title: "Porovnaj",
        text: "S minulým rokom alebo s inou stanicou. Porovnávame vždy rovnaké dni v roku.",
      },
      { title: "Obrázok", text: "Graf si stiahneš ako obrázok na Facebook alebo do príbehu." },
    ],
  },
  {
    id: "bleskova-bilancia",
    group: "statistiky",
    title: "Blesková bilancia",
    what: "Koľko výbojov sme zachytili nad Slovenskom.",
    to: "/bleskova-bilancia",
    tips: [
      { title: "Obdobie", text: "Dnes, včera, 7 dní, 30 dní alebo celý rok." },
      { title: "Okresy", text: "Ťukni na okres na mape a zobrazí sa jeho počet." },
      {
        title: "Počty sú orientačné",
        text: "Pri silnej búrke môže byť výbojov v skutočnosti viac.",
      },
    ],
  },

  {
    id: "aktuality",
    group: "viac",
    title: "Aktuality",
    what: "Články o tom, čo sa v počasí deje a čo nás čaká.",
    to: "/aktuality",
    tips: [
      {
        title: "Najnovšie hore",
        text: "Pri každom článku vidíš dátum, sleduj, či je ešte aktuálny.",
      },
      {
        title: "Nič nezmeškaj",
        text: "V profile si zapni upozornenie na nové články.",
      },
    ],
  },
  {
    id: "encyklopedia",
    group: "viac",
    title: "SWSkopédia",
    what: "Vysvetlenia pojmov a javov, od námrazy po downburst.",
    to: "/encyklopedia",
    tips: [
      { title: "Kategórie", text: "Tlačidlami hore vyberieš len oblaky, fronty či zaujímavosti." },
      { title: "Hľadáš jedno slovo?", text: "Použi lupu v hlavičke." },
    ],
  },
  {
    id: "obloha",
    group: "viac",
    title: "Astronómia",
    what: "Slnko, Mesiac, planéty, meteorické roje a zatmenia.",
    to: "/obloha",
    tips: [
      { title: "Vyber miesto", text: "Časy východu a západu sa podľa miesta líšia." },
      {
        title: "Uvidím to?",
        text: "Pred pozorovaním pozri aj Družicu, či nebude zamračené.",
      },
    ],
  },
  {
    id: "zemetrasenia",
    group: "viac",
    title: "Zemetrasenia",
    what: "Otrasy na Slovensku a v susedných krajinách.",
    to: "/zemetrasenia",
    tips: [
      { title: "Magnitúda", text: "Do 2 ich ľudia zvyčajne necítia, od 3 už často áno." },
      { title: "Biely okraj", text: "Otras z posledných 24 hodín." },
      { title: "Filtre", text: "Vyberieš obdobie, silu aj krajinu." },
    ],
  },
  {
    id: "diskusia",
    group: "viac",
    title: "Diskusia",
    what: "Miesto na otázky a debatu o počasí.",
    to: "/diskusia",
    tips: [
      { title: "Čítanie", text: "Témy si prečíta každý, aj bez účtu." },
      { title: "Písanie", text: "Na novú tému alebo odpoveď sa treba prihlásiť." },
      {
        title: "Čo sa deje vonku",
        text: "Na to je lepšie Hlásenie, ostatní ho hneď uvidia na mape.",
      },
    ],
  },
  {
    id: "deti",
    group: "viac",
    title: "Pre deti",
    what: "Počasie pre deti od 7 do 10 rokov: témy, obrázky a kvízy.",
    to: "/deti",
    tips: [
      { title: "Prečítaj mi", text: "Web tému prečíta nahlas. Skontroluj, či máš zapnutý zvuk." },
      { title: "Kvíz", text: "Je pri každej téme. Veľký kvíz mieša otázky zo všetkých." },
      { title: "Pokrok a diplom", text: "Ukladajú sa len v tomto prehliadači, účet netreba." },
    ],
  },
  {
    id: "ucitelky",
    group: "viac",
    title: "Pre učiteľov",
    what: "Podklady na hodinu, pracovné listy a kvíz pre celú triedu.",
    to: "/deti/pre-ucitelky",
    tips: [
      { title: "Pracovný list", text: "Pri každej téme. Otvor ho a vytlač na bežný papier A4." },
      {
        title: "Kvíz pre triedu",
        text: "Otvor na tabuli alebo projektore, vyber tému a počet otázok.",
      },
      {
        title: "Celá obrazovka",
        text: "Tlačidlo pri otázke zväčší kvíz, aby ho videla celá trieda.",
      },
    ],
  },
];

const BY_ID = new Map(HELP_TOPICS.map((t) => [t.id, t]));
const topic = (id: string): HelpTopic => BY_ID.get(id) ?? HELP_TOPICS[0]!;

/** Prvá zhoda vyhráva, preto sú konkrétnejšie adresy vyššie. */
const ROUTES: [RegExp, string][] = [
  [/^\/$/, "uvod"],
  [/^\/tu-a-teraz/, "tu-a-teraz"],
  [/^\/(auth|reset-password|vitaj)/, "ucet"],
  [/^\/profil/, "profil"],
  [/^\/radar-europa/, "radar-europa"],
  [/^\/(radar|mapa)/, "radar"],
  [/^\/druzica/, "druzica"],
  [/^\/pocasie\/./, "okres"],
  [/^\/pocasie/, "teplota"],
  [/^\/zrazky/, "zrazky"],
  [/^\/vietor/, "vietor"],
  [/^\/tlak/, "tlak"],
  [/^\/blesky/, "blesky"],
  [/^\/snehova-pokryvka/, "sneh"],
  [/^\/hlasenia/, "hlasenia"],
  [/^\/predpovede/, "predpovede"],
  [/^\/predpoved-okresy/, "okres"],
  [/^\/model-/, "mapy-modelov"],
  [/^\/vyskove-mapy/, "vyskove-mapy"],
  [/^\/odchylky/, "odchylky"],
  [/^\/uspesnost/, "uspesnost"],
  [/^\/pribehy/, "pribehy"],
  [/^\/archiv/, "archiv"],
  [/^\/rocne-statistiky/, "rocne-statistiky"],
  [/^\/bleskova-bilancia/, "bleskova-bilancia"],
  [/^\/aktuality/, "aktuality"],
  [/^\/encyklopedia/, "encyklopedia"],
  [/^\/obloha/, "obloha"],
  [/^\/zemetrasenia/, "zemetrasenia"],
  [/^\/diskusia/, "diskusia"],
  [/^\/deti\/(pre-ucitelky|trieda)/, "ucitelky"],
  [/^\/deti/, "deti"],
];

/**
 * Nápoveda pre adresu. Stránky susedných krajín (/cz/radar) používajú tú istú,
 * len bez vecí, ktoré majú iba slovenské stránky. Null = otáznik sa neukáže.
 */
export function helpForPath(pathname: string, search = ""): HelpTopic | null {
  if (!hasHelp(pathname)) return null;
  const m = /^\/(cz|at|pl|hu)(?=\/|$)/.exec(pathname);
  const path = (m ? pathname.slice(m[0].length) : pathname) || "/";
  if (/^\/hlasenia/.test(path) && /[?&]zobrazit=sneh/.test(search)) return topic("sneh");
  const found = topic(ROUTES.find(([re]) => re.test(path))?.[1] ?? "web");
  return m ? { ...found, tips: found.tips.filter((t) => !t.skOnly) } : found;
}
