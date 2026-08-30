import {
  CloudHail,
  CloudRain,
  CloudSun,
  Snowflake,
  Sun,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type QuizQuestion = {
  q: string;
  options: string[];
  correct: number;
  why: string;
};

export type KidsTopic = {
  slug: string;
  title: string;
  short: string;
  icon: LucideIcon;
  /** Krátky opis pre dlaždicu a SEO popis. */
  lead: string;
  whatIsIt: string[];
  howItWorks: { step: string; text: string }[];
  wow: string;
  outdoor: { yes: string[]; no: string[] };
  indoor: { yes: string[]; no: string[] };
  moreLink?: { to: string; label: string };
  teacher: {
    goals: string[];
    discussion: string[];
    experiment: string;
  };
  quiz: QuizQuestion[];
};

export const KIDS_TOPICS: KidsTopic[] = [
  {
    slug: "burka",
    title: "Búrka",
    short: "Blesk, hrom a čierny mrak",
    icon: Zap,
    lead: "Prečo blýska a hrmí a čo robiť, keď ťa búrka zastihne vonku alebo doma.",
    whatIsIt: [
      "Búrka je veľmi vysoký tmavý mrak, v ktorom sa vo vnútri všetko divo mieša.",
      "V mraku do seba narážajú kúsky ľadu a vodné kvapky. Tým sa v mraku vyrobí elektrina.",
      "Keď je tej elektriny priveľa, vyskočí von ako blesk. Vzduch okolo blesku sa rýchlo nafúkne a to prásknutie počujeme ako hrom.",
    ],
    howItWorks: [
      { step: "Slnko hreje", text: "Zem sa cez deň zohreje a nad ňou sa ohreje vzduch." },
      { step: "Teplo stúpa hore", text: "Teplý vzduch je ľahký, takže sa dvíha do výšky ako balón." },
      {
        step: "Rastie mrak",
        text: "Vo výške je zima. Para v teplom vzduchu sa zmení na kvapky a kúsky ľadu — vzniká obrovský mrak.",
      },
      {
        step: "Blesk a hrom",
        text: "Kúsky ľadu do seba narážajú, vyrobia elektrinu a tá vyskočí ako blesk. Potom počuješ hrom.",
      },
    ],
    wow: "Blesk je 5-krát horúcejší ako povrch Slnka. Svetlo vidíš hneď, ale zvuk je pomalší — spočítaj sekundy medzi bleskom a hromom a vydeľ tromi. Vyjde ti, koľko kilometrov je búrka ďaleko.",
    outdoor: {
      yes: [
        "Hneď choď do budovy alebo do auta so zatvorenými oknami.",
        "Ak si na kúpalisku alebo pri vode, okamžite vyjdi von z vody.",
        "Zavolaj dospelému a povedz mu, kde si.",
        "Ak nemáš kam ísť, čupni si nízko k zemi s nohami pri sebe, ďaleko od stromov.",
      ],
      no: [
        "Neschovávaj sa pod osamelý strom — do vysokého stromu blesk udrie najradšej.",
        "Nestoj na kopci, na ihrisku ani na otvorenej lúke.",
        "Nedrž v ruke dáždnik, bicykel ani kovovú tyč.",
        "Nezostávaj vo vode ani na lodičke.",
      ],
    },
    indoor: {
      yes: [
        "Zatvor okná a dvere.",
        "Zostaň v izbe, ďalej od okna.",
        "Ak sa bojíš, povedz to niekomu — búrka je hlučná, ale doma si v bezpečí.",
      ],
      no: [
        "Nesprchuj sa a nepúšťaj vodu — potrubie vedie elektrinu.",
        "Nedrž nabíjačku v zásuvke, radšej ju vytiahni.",
        "Nechoď na balkón fotiť blesky.",
      ],
    },
    moreLink: { to: "/blesky", label: "Pozri, kde práve blýska" },
    teacher: {
      goals: [
        "Dieťa vlastnými slovami vysvetlí, ako vzniká blesk a prečo počujeme hrom neskôr.",
        "Dieťa vymenuje aspoň tri pravidlá bezpečného správania počas búrky.",
      ],
      discussion: [
        "Prečo blesk vidíme skôr, ako hrom počujeme?",
        "Kde v našej obci by bolo počas búrky najnebezpečnejšie?",
        "Čo by si urobil, keby ťa búrka zastihla na ceste zo školy?",
      ],
      experiment:
        "Odmeraj vzdialenosť búrky: pri najbližšej búrke (z okna!) počítajte sekundy od blesku po hrom a delte tromi — dostanete kilometre.",
    },
    quiz: [
      {
        q: "Prečo počuješ hrom neskôr ako vidíš blesk?",
        options: ["Lebo hrom je ďalej", "Lebo zvuk je pomalší ako svetlo", "Lebo hrom sa najprv nadýchne"],
        correct: 1,
        why: "Svetlo letí veľmi rýchlo, zvuk oveľa pomalšie — preto ho počuješ až po chvíli.",
      },
      {
        q: "Kde sa počas búrky určite NEschováš?",
        options: ["Pod osamelý strom", "V dome", "V aute so zatvorenými oknami"],
        correct: 0,
        why: "Do vysokého osamelého stromu udrie blesk najľahšie.",
      },
      {
        q: "Si na kúpalisku a zahrmí. Čo urobíš?",
        options: ["Doplávam ešte jedno kolo", "Hneď vyjdem z vody a idem do budovy", "Ľahnem si na lehátko"],
        correct: 1,
        why: "Voda vedie elektrinu, preto treba z vody okamžite von.",
      },
      {
        q: "Čo doma počas búrky radšej nerob?",
        options: ["Zatvoriť okno", "Sprchovať sa", "Čítať knihu"],
        correct: 1,
        why: "Voda a potrubie vedú elektrinu, so sprchou počkaj po búrke.",
      },
      {
        q: "Ako vzniká búrkový mrak?",
        options: [
          "Teplý vzduch stúpa hore a vo výške sa mení na kvapky a ľad",
          "Niekto ho nafúka",
          "Vyfúkne ho vietor z hôr",
        ],
        correct: 0,
        why: "Teplý vlhký vzduch stúpa, vo výške chladne a vzniká vysoký búrkový mrak.",
      },
    ],
  },
  {
    slug: "dazd",
    title: "Dážď a povodeň",
    short: "Odkiaľ padá voda z neba",
    icon: CloudRain,
    lead: "Ako sa voda dostane do mraku, prečo prší a čo robiť pri prívalovom daždi.",
    whatIsIt: [
      "Voda z riek, jazier a mlák sa od slnka mení na neviditeľnú paru a stúpa hore.",
      "Vo výške je chladno, para sa zmení na maličké kvapôčky — z tých je mrak.",
      "Keď sa kvapôčky spoja do veľkých kvapiek, sú ťažké a spadnú dolu. To je dážď.",
    ],
    howItWorks: [
      { step: "Voda sa vyparí", text: "Slnko ohreje mláku a voda odletí hore ako para." },
      { step: "Vznikne mrak", text: "Hore je zima, para sa zrazí na drobné kvapôčky." },
      { step: "Kvapky rastú", text: "Kvapôčky sa spájajú, až sú priťažké." },
      { step: "Prší", text: "Ťažké kvapky padnú na zem a voda putuje späť do riek. Kolotoč sa opakuje." },
    ],
    wow: "Jedna dažďová kvapka padá z mraku aj niekoľko minút a letí rýchlosťou bicykla. A voda, ktorá dnes prší, tu bola už za čias dinosaurov — je to stále tá istá voda dokola.",
    outdoor: {
      yes: [
        "Obleč si pršiplášť alebo si vezmi dáždnik (ak neblýska).",
        "Choď po chodníku, nie popri rozvodnenom potoku.",
        "Keď prší veľmi silno, počkaj v suchu — prehánka často trvá len chvíľu.",
      ],
      no: [
        "Nechoď brodiť do rozvodneného potoka ani do veľkých kaluží pri ceste — nevidíš, čo je pod vodou.",
        "Nechoď do podchodu alebo podjazdu, keď je tam voda.",
        "Nehraj sa pri kanáloch a mrežiach, voda ťa môže strhnúť.",
      ],
    },
    indoor: {
      yes: [
        "Zatvor okná, aby nezateklo.",
        "Ak vidíš, že voda vteká do pivnice, hneď to povedz dospelému.",
        "Pri búrkovom daždi platia aj pravidlá pre búrku.",
      ],
      no: ["Nechoď sám do zatopenej pivnice ani garáže.", "Nedotýkaj sa zásuviek mokrými rukami."],
    },
    moreLink: { to: "/zrazky", label: "Pozri mapu zrážok" },
    teacher: {
      goals: [
        "Dieťa opíše kolobeh vody vlastnými slovami.",
        "Dieťa vysvetlí, prečo je rozvodnený potok nebezpečný.",
      ],
      discussion: [
        "Kam odteká voda z nášho ihriska, keď silno prší?",
        "Prečo sa nikdy nemá vchádzať do zatopeného podchodu?",
      ],
      experiment:
        "Kolobeh v pohári: do pohára daj trochu teplej vody, prikry tanierikom s kockou ľadu a sleduj, ako sa zospodu tvoria kvapky — mini dážď.",
    },
    quiz: [
      {
        q: "Z čoho je mrak?",
        options: ["Z vaty", "Z maličkých kvapôčok vody a ľadu", "Z dymu"],
        correct: 1,
        why: "Mrak tvoria drobné kvapôčky vody a kryštáliky ľadu.",
      },
      {
        q: "Prší veľmi silno a v podchode stojí voda. Čo urobíš?",
        options: ["Prejdem rýchlo cez vodu", "Nájdem inú cestu", "Skúsim, aká je hlboká"],
        correct: 1,
        why: "Pod vodou môže byť otvorený kanál alebo hlboká jama. Nikdy do nej nevstupuj.",
      },
      {
        q: "Odkiaľ sa voda dostane do mraku?",
        options: ["Vyparí sa zo zeme a z riek", "Prinesú ju vtáky", "Vyrobí ju vietor"],
        correct: 0,
        why: "Slnko odparí vodu, tá stúpa hore a vytvorí mrak.",
      },
      {
        q: "Prívalový dážď znamená…",
        options: ["Jemné mrholenie celý deň", "Veľmi veľa vody za krátky čas", "Dážď v zime"],
        correct: 1,
        why: "Prívalový dážď spadne rýchlo a voda sa nestihne vsiaknuť — vtedy vznikajú záplavy.",
      },
    ],
  },
  {
    slug: "vietor",
    title: "Vietor",
    short: "Vzduch, ktorý sa ponáhľa",
    icon: Wind,
    lead: "Prečo fúka vietor, čo je náraz vetra a ako sa správať, keď je vonku víchrica.",
    whatIsIt: [
      "Vietor je vzduch, ktorý sa presúva z jedného miesta na druhé.",
      "Niekde je vzduchu natlačeného viac, inde menej. Vzduch sa vždy ponáhľa tam, kde ho je menej — a to cítime ako vietor.",
      "Keď zafúka na chvíľu oveľa silnejšie, voláme to náraz vetra.",
    ],
    howItWorks: [
      { step: "Slnko hreje nerovnako", text: "Lúku zohreje viac ako les alebo jazero." },
      { step: "Teplý vzduch stúpa", text: "Nad teplým miestom sa vzduch dvíha hore." },
      { step: "Vzniká medzera", text: "Dolu ostane menej vzduchu — treba ju doplniť." },
      { step: "Fúka", text: "Vzduch z okolia sa presunie na uvoľnené miesto. To je vietor." },
    ],
    wow: "Najsilnejší náraz vetra na Slovensku mal cez 280 km/h na Chopku — to je rýchlejšie ako pretekárske auto. Bežný vietor, ktorý ti rozstrapatí vlasy, má len asi 20 km/h.",
    outdoor: {
      yes: [
        "Pri silnom vetre choď radšej dnu.",
        "Ak musíš von, choď stredom chodníka, ďalej od stromov, plotov a striech.",
        "Drž si čiapku a batoh, kráčaj pokojne a pevne.",
      ],
      no: [
        "Nechoď do lesa ani do parku — konáre a celé stromy môžu spadnúť.",
        "Nestoj pod reklamnými tabuľami, lešením a plechovými strechami.",
        "Nedotýkaj sa spadnutého drôtu — hneď to povedz dospelému.",
        "Nepúšťaj šarkana pri elektrickom vedení.",
      ],
    },
    indoor: {
      yes: [
        "Zatvor okná aj balkónové dvere.",
        "Pomôž odložiť z balkóna kvetináče a ľahké veci.",
        "Zostaň v izbe ďalej od veľkých okien.",
      ],
      no: ["Nevykláňaj sa z okna.", "Nechoď na balkón pozerať, ako fúka."],
    },
    moreLink: { to: "/vietor", label: "Pozri, kde teraz najviac fúka" },
    teacher: {
      goals: [
        "Dieťa vysvetlí, že vietor je pohybujúci sa vzduch.",
        "Dieťa vie, kde je pri víchrici nebezpečno a prečo.",
      ],
      discussion: [
        "Podľa čoho spoznáš, že vonku fúka silný vietor, aj keď si v triede?",
        "Ktoré miesta v okolí školy sú pri víchrici nebezpečné?",
      ],
      experiment:
        "Vyrobte veterník z papiera a skúšajte, kde na školskom dvore sa točí najrýchlejšie. Nakreslite si jednoduchú mapu vetra.",
    },
    quiz: [
      {
        q: "Čo je vietor?",
        options: ["Vzduch, ktorý sa presúva", "Dych oblakov", "Studená voda vo vzduchu"],
        correct: 0,
        why: "Vietor je jednoducho vzduch v pohybe.",
      },
      {
        q: "Vonku je víchrica. Kadiaľ pôjdeš domov?",
        options: ["Skratkou cez park", "Po chodníku ďalej od stromov", "Popri lešení"],
        correct: 1,
        why: "Stromy, konáre a lešenie sú pri silnom vetre najnebezpečnejšie.",
      },
      {
        q: "Našiel si na zemi spadnutý elektrický drôt. Čo urobíš?",
        options: ["Odhodím ho palicou", "Nedotknem sa ho a poviem to dospelému", "Preskočím ho"],
        correct: 1,
        why: "Spadnutý drôt môže byť pod prúdom. Drž sa ďaleko a zavolaj pomoc.",
      },
      {
        q: "Ako sa volá krátke silné zafúkanie?",
        options: ["Náraz vetra", "Prehánka", "Fujavica"],
        correct: 0,
        why: "Krátke zosilnenie vetra sa volá náraz vetra.",
      },
    ],
  },
  {
    slug: "krupy",
    title: "Krúpy",
    short: "Ľadové guľky z búrky",
    icon: CloudHail,
    lead: "Ako sa v mraku vyrobia ľadové guľky a čo robiť, keď začnú padať.",
    whatIsIt: [
      "Krúpy sú kúsky ľadu, ktoré padajú z búrkového mraku.",
      "V mraku fúka silný prúd vzduchu smerom hore. Ten vozí kvapku stále dokola.",
      "Pri každom kolečku sa na kvapku primrzne ďalšia vrstva ľadu, až je taká ťažká, že spadne na zem.",
    ],
    howItWorks: [
      { step: "Kvapka ide hore", text: "Silný prúd vzduchu vynesie kvapku vysoko do mraku." },
      { step: "Zamrzne", text: "Hore je veľká zima, kvapka sa zmení na ľadovú guľôčku." },
      { step: "Rastie", text: "Guľôčka sa vozí hore-dole a naberá ďalšie a ďalšie vrstvy ľadu." },
      { step: "Padá", text: "Keď je pritažká na to, aby ju vzduch udržal, padne na zem." },
    ],
    wow: "Keby si krúpu rozrezal, videl by si vrstvy ako na cibuli — každá vrstva je jedno kolečko v mraku. Najväčšie krúpy na svete boli veľké ako pomaranč.",
    outdoor: {
      yes: [
        "Hneď sa schovaj do budovy alebo do auta.",
        "Chráň si hlavu batohom alebo rukami, kým bežíš do úkrytu.",
        "Po krupobití daj pozor na klzkú zem — ľad kĺže ako v zime.",
      ],
      no: [
        "Nezostávaj vonku pozerať, aké sú veľké.",
        "Nezbieraj krúpy na otvorenom priestranstve, kým ešte padajú.",
        "Nechoď pod sklenené strechy a prístrešky.",
      ],
    },
    indoor: {
      yes: ["Zatvor okná a odstúp od nich.", "Zaťahni roletu, ak ju máte."],
      no: ["Nestoj pri veľkom okne — krúpy môžu sklo rozbiť.", "Nechoď von hneď, kým krupobitie neprestane."],
    },
    moreLink: { to: "/radar", label: "Pozri radar zrážok" },
    teacher: {
      goals: [
        "Dieťa vysvetlí, prečo majú krúpy vrstvy.",
        "Dieťa vie, ako sa chrániť pri krupobití.",
      ],
      discussion: [
        "Prečo krúpy padajú v lete, keď je teplo?",
        "Čo môžu krúpy poškodiť v našej dedine alebo meste?",
      ],
      experiment:
        "Ak nabudúce padajú krúpy, po skončení pozbierajte niekoľko kusov do pohára, odmerajte pravítkom a rozrežte jednu na polovicu — hľadajte vrstvy.",
    },
    quiz: [
      {
        q: "Prečo majú krúpy vrstvy ako cibuľa?",
        options: [
          "Lebo sa v mraku vozia hore-dole a nabaľujú ľad",
          "Lebo ich niekto natrel",
          "Lebo sa zlepia z viacerých snehových vločiek",
        ],
        correct: 0,
        why: "Každá vrstva vznikne pri jednom kolečku hore a dole v búrkovom mraku.",
      },
      {
        q: "Padajú veľké krúpy a ty si vonku. Čo urobíš?",
        options: ["Chránim si hlavu a bežím do budovy", "Ostanem stáť a natáčam video", "Skryjem sa pod sklenený prístrešok"],
        correct: 0,
        why: "Krúpy môžu poriadne udrieť. Chráň si hlavu a hľadaj pevný úkryt.",
      },
      {
        q: "Z akého mraku padajú krúpy?",
        options: ["Z búrkového", "Z hmly", "Z rannej oblačnosti"],
        correct: 0,
        why: "Krúpy vznikajú len vo veľkých búrkových mrakoch so silným prúdom vzduchu.",
      },
    ],
  },
  {
    slug: "sneh-mraz",
    title: "Sneh, ľad a mráz",
    short: "Keď je voda studená",
    icon: Snowflake,
    lead: "Prečo je každá vločka iná, čo je poľadovica a ako sa nezraniť v zime.",
    whatIsIt: [
      "Keď je vo výške veľká zima, para sa nezmení na kvapku, ale rovno na ľadový kryštálik.",
      "Kryštáliky sa spájajú a padajú ako snehové vločky.",
      "Keď na studenú zem naprší dážď, hneď primrzne a vznikne poľadovica — tenký, veľmi klzký ľad.",
    ],
    howItWorks: [
      { step: "Zima vo výške", text: "Vo vysokom mraku je hlboko pod nulou." },
      { step: "Vzniká kryštálik", text: "Para primrzne priamo na ľadový kryštálik, vždy so šiestimi ramenami." },
      { step: "Vločka rastie", text: "Kryštáliky sa cestou spájajú do väčších vločiek." },
      { step: "Sneží", text: "Ak je aj pri zemi chladno, vločka doletí ako sneh. Ak je teplo, cestou sa roztopí na dážď." },
    ],
    wow: "Každá snehová vločka má šesť ramien a neexistujú dve úplne rovnaké. A 10 centimetrov snehu sa roztopí asi na jeden centimeter vody.",
    outdoor: {
      yes: [
        "Obleč si čiapku, rukavice a topánky s dobrou podrážkou.",
        "Kráčaj po posypanom chodníku a drobnými krokmi.",
        "Sánkuj sa len tam, kde svah nekončí na ceste.",
        "Ruky drž vonku z vreciek, aby si sa vedel zachytiť.",
      ],
      no: [
        "Nikdy nechoď na zamrznutý rybník ani potok — ľad môže prasknúť.",
        "Nechytaj sa áut a nekĺž sa za nimi.",
        "Nehádž snehové gule so zamrznutým stredom.",
        "Nechoď pod strechu, z ktorej visia cencúle.",
      ],
    },
    indoor: {
      yes: ["Po príchode sa prezleč zo studeného a mokrého.", "Daj si teplý čaj a zohrej sa."],
      no: ["Nezohrievaj si premrznuté prsty horúcou vodou — bolí to a škodí; použi vlažnú."],
    },
    teacher: {
      goals: ["Dieťa vysvetlí rozdiel medzi snehom, ľadom a poľadovicou.", "Dieťa vymenuje pravidlá bezpečnej zimy."],
      discussion: ["Prečo sa v zime posypávajú chodníky?", "Kde v okolí školy býva najklzkejšie?"],
      experiment:
        "Chyť vločku na tmavý studený papier a pozri si ju cez lupu — spočítajte ramená (vždy ich je šesť).",
    },
    quiz: [
      {
        q: "Koľko ramien má snehová vločka?",
        options: ["Štyri", "Šesť", "Osem"],
        correct: 1,
        why: "Ľadové kryštáliky rastú vždy do šiestich ramien.",
      },
      {
        q: "Čo je poľadovica?",
        options: ["Hrubý sneh", "Tenký klzký ľad na zemi", "Hmla v zime"],
        correct: 1,
        why: "Dážď primrzne na studenú zem a vznikne veľmi klzká vrstvička ľadu.",
      },
      {
        q: "Kamarát ťa volá na zamrznutý rybník. Čo urobíš?",
        options: ["Pôjdem, keď pôjde prvý", "Nepôjdem a poviem to dospelému", "Skúsim, či ľad drží"],
        correct: 1,
        why: "Ľad na rybníku môže kdekoľvek prasknúť. Nikdy naň nechoď.",
      },
    ],
  },
  {
    slug: "horucava",
    title: "Horúčava a slnko",
    short: "Keď je vonku priveľmi teplo",
    icon: Sun,
    lead: "Prečo býva v lete extrémne teplo, čo robí slnko s pokožkou a ako sa nespáliť a neprehriať.",
    whatIsIt: [
      "Slnko zohrieva zem a od zeme sa ohrieva vzduch. Preto býva najteplejšie popoludní, nie na obed.",
      "Asfalt a betón držia teplo, preto je v meste ešte horúcejšie ako na lúke.",
      "Zo slnka prichádza aj neviditeľné UV žiarenie — to spôsobuje spálenie pokožky.",
    ],
    howItWorks: [
      { step: "Slnko svieti", text: "Lúče dopadnú na zem a zohrejú ju." },
      { step: "Zem hreje vzduch", text: "Od horúcej zeme sa ohrieva vzduch nad ňou." },
      { step: "Teplo sa hromadí", text: "Ak niekoľko dní nezaprší, teplo sa nabaľuje a vzniká horúčava." },
      { step: "Telo sa potí", text: "Potenie je chladenie tela — preto treba stále dopĺňať vodu." },
    ],
    wow: "Najvyššia teplota nameraná na Slovensku je 40,3 °C (Hurbanovo, 2007). Auto na slnku sa vnútri zohreje na 60 °C už za pol hodinu — preto v ňom nikdy nesmie ostať dieťa ani pes.",
    outdoor: {
      yes: [
        "Pi vodu, aj keď nie si smädný.",
        "Nos čiapku alebo šiltovku a slnečné okuliare.",
        "Natri sa opaľovacím krémom.",
        "Medzi 11. a 15. hodinou buď radšej v tieni.",
      ],
      no: [
        "Nešportuj naplno v najväčšej horúčave.",
        "Nepi sladké bublinkové nápoje namiesto vody.",
        "Nenechávaj nikoho (ani psa) v aute.",
      ],
    },
    indoor: {
      yes: ["Ráno vyvetraj a cez deň zatiahni žalúzie.", "Daj si vlažnú sprchu.", "Odpočívaj v najteplejšej časti dňa."],
      no: ["Nepi ľadovú vodu naraz vo veľkom.", "Nesmeruj ventilátor priamo na hlavu dlhé hodiny."],
    },
    moreLink: { to: "/pocasie", label: "Pozri aktuálne teploty" },
    teacher: {
      goals: ["Dieťa vie, prečo je popoludní teplejšie ako na obed.", "Dieťa pozná pravidlá pitného režimu a ochrany pred slnkom."],
      discussion: ["Kde v našom meste je v lete najhorúcejšie a kde najchladnejšie?", "Prečo sú stromy v meste dôležité?"],
      experiment:
        "Polož teplomer na slnko na asfalt, na trávu a do tieňa. Po 10 minútach porovnajte hodnoty a nakreslite stĺpcový graf.",
    },
    quiz: [
      {
        q: "Kedy býva vonku najteplejšie?",
        options: ["Na obed o 12:00", "Popoludní okolo 15:00", "Ráno o 9:00"],
        correct: 1,
        why: "Zem sa najprv musí zohriať, preto vrchol teploty príde až popoludní.",
      },
      {
        q: "Čo je najlepšie piť v horúčave?",
        options: ["Vodu", "Sladkú kolu", "Energetický nápoj"],
        correct: 0,
        why: "Voda telu najlepšie doplní to, čo stratí potením.",
      },
      {
        q: "Prečo nesmie nikto ostať v zaparkovanom aute na slnku?",
        options: ["Lebo sa nudí", "Lebo sa vnútri rýchlo zohreje na nebezpečnú teplotu", "Lebo sa vybije batéria"],
        correct: 1,
        why: "Auto na slnku sa za pol hodinu zohreje aj na 60 °C.",
      },
    ],
  },
  {
    slug: "hmla",
    title: "Hmla",
    short: "Mrak, ktorý si sadol na zem",
    icon: CloudSun,
    lead: "Prečo ráno nič nevidno a ako byť v hmle dobre viditeľný.",
    whatIsIt: [
      "Hmla je vlastne mrak, ktorý leží priamo na zemi.",
      "Vzniká, keď sa vzduch pri zemi ochladí a para sa v ňom zmení na maličké kvapôčky.",
      "Tie kvapôčky rozptýlia svetlo, a preto do diaľky nič nevidíš.",
    ],
    howItWorks: [
      { step: "Zem vychladne", text: "V noci sa zem ochladí, najmä keď je jasno a bezvetrie." },
      { step: "Vzduch chladne", text: "Vzduch tesne nad zemou sa ochladí od zeme." },
      { step: "Para sa zrazí", text: "Vlhkosť sa zmení na drobné kvapôčky." },
      { step: "Je hmla", text: "Kvapôčky visia vo vzduchu, kým ich slnko cez deň nezohreje a nerozpustí." },
    ],
    wow: "V hustej hmle vidíš menej ako 50 metrov — to je kratšie ako školská chodba a bazén dokopy. Vodič v aute ťa v tmavom oblečení uvidí až na pár krokov.",
    outdoor: {
      yes: [
        "Obleč si niečo svetlé a nos reflexné prvky na bunde alebo batohu.",
        "Cez cestu prechádzaj len na priechode a poriadne sa rozhliadni.",
        "Choď po chodníku; ak chodník nie je, kráčaj oproti autám pri kraji.",
      ],
      no: ["Nebicykluj bez svetla.", "Nechoď na výlet do neznámeho terénu.", "Nepobehuj po ceste — auto ťa nemusí vidieť."],
    },
    indoor: {
      yes: ["Ráno sa pozri von a povedz rodičom, že je hmla — treba vyraziť skôr."],
      no: [],
    },
    teacher: {
      goals: ["Dieťa vysvetlí, že hmla je mrak pri zemi.", "Dieťa vie, ako byť v hmle dobre viditeľné."],
      discussion: ["Prečo býva hmla najčastejšie ráno a v údolí pri rieke?", "Ako nás vidí vodič v hmle?"],
      experiment:
        "Dýchni na studené okno alebo zrkadlo — para sa zrazí na kvapôčky. To isté sa deje pri vzniku hmly.",
    },
    quiz: [
      {
        q: "Čo je hmla?",
        options: ["Dym z komínov", "Mrak, ktorý leží na zemi", "Jemný dážď"],
        correct: 1,
        why: "Hmla je oblak z drobných kvapôčok vody priamo pri zemi.",
      },
      {
        q: "Ideš ráno v hmle do školy. Čo je najdôležitejšie?",
        options: ["Byť dobre viditeľný — svetlé oblečenie a reflexné prvky", "Ísť rýchlejšie", "Ísť skratkou cez cestu"],
        correct: 0,
        why: "V hmle je hlavné, aby ťa vodiči videli včas.",
      },
      {
        q: "Kedy sa hmla najčastejšie rozplynie?",
        options: ["Keď ju slnko cez deň zohreje", "Keď sa zotmie", "Keď zafúka od juhu ráno"],
        correct: 0,
        why: "Slnko vzduch zohreje a kvapôčky sa vyparia.",
      },
    ],
  },
];

export function getTopic(slug: string) {
  return KIDS_TOPICS.find((t) => t.slug === slug);
}

/** Univerzálne pravidlá — spoločné pre všetky javy. */
export const SAFETY_BASICS = [
  "Keď je vonku nebezpečné počasie, prvé pravidlo znie: choď dnu.",
  "Vždy povedz dospelému, kde si a kam ideš.",
  "Tiesňové číslo je 112 — voláme ho len vtedy, keď sa niekomu naozaj niečo stalo.",
  "Ráno sa pozri na predpoveď a obleč sa podľa počasia, nie podľa včerajška.",
  "Keď počuješ výstrahu, ber ju vážne aj vtedy, keď je práve vonku pekne.",
];
