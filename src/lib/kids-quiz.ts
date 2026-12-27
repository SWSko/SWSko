import { KIDS_QUIZ_IMAGES } from "@/lib/kids-quiz-images";
import { NEW_KIDS_QUIZ } from "@/lib/kids-quiz-new";

export type QuizQuestion = {
  q: string;
  options: string[];
  correct: number;
  why: string;
  /** prázdne = bez obrázka (zobrazí sa ilustrácia témy) */
  image: string;
  /** téma otázky (pre ilustráciu a pokrok) */
  topic?: string;
  imageAlt: string;
  /** Farebný nádych ilustrácie. */
  tone?: "safe" | "danger" | "info";
};

const KIDS_QUIZ_DATA: Record<string, Omit<QuizQuestion, "image" | "imageAlt">[]> = {
  burka: [
    {
      q: "Prečo počuješ hrom neskôr, ako vidíš blesk?",
      options: [
        "Lebo hrom je ďalej",
        "Lebo zvuk je pomalší ako svetlo",
        "Lebo hrom sa najprv nadýchne",
      ],
      correct: 1,
      why: "Svetlo letí veľmi rýchlo, zvuk oveľa pomalšie — preto ho počuješ až po chvíli.",
      tone: "info",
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
      tone: "info",
    },
    {
      q: "Kde sa počas búrky určite NEschováš?",
      options: ["Pod osamelý strom", "V dome", "V aute so zatvorenými oknami"],
      correct: 0,
      why: "Do vysokého osamelého stromu udrie blesk najľahšie.",
      tone: "danger",
    },
    {
      q: "Si na kúpalisku a zahrmí. Čo urobíš?",
      options: [
        "Doplávam ešte jedno kolo",
        "Hneď vyjdem z vody a idem do budovy",
        "Ľahnem si na lehátko",
      ],
      correct: 1,
      why: "Voda vedie elektrinu, preto treba z vody okamžite von.",
      tone: "danger",
    },
    {
      q: "Čo doma počas búrky radšej nerob?",
      options: ["Zatvoriť okno", "Sprchovať sa", "Čítať knihu"],
      correct: 1,
      why: "Voda a potrubie vedú elektrinu, so sprchou počkaj po búrke.",
      tone: "danger",
    },
    {
      q: "Búrka ťa zastihla na veľkej lúke a nie je kam ísť. Čo je najbezpečnejšie?",
      options: [
        "Ľahnúť si na zem naplocho",
        "Čupnúť si nízko, nohy pri sebe, ďaleko od stromov",
        "Bežať na kopec, aby ma bolo vidieť",
      ],
      correct: 1,
      why: "Čupni si čo najnižšie s nohami pri sebe — nechceš byť najvyšší bod, ale ani sa dotýkať zeme celým telom.",
      tone: "safe",
    },
    {
      q: "Čo by si počas búrky nemal držať v ruke vonku?",
      options: ["Kovovú tyč alebo dáždnik", "Vreckovku", "Plyšovú hračku"],
      correct: 0,
      why: "Vysoké kovové veci priťahujú blesk. Odlož ich a schovaj sa.",
      tone: "danger",
    },
    {
      q: "Medzi bleskom a hromom si napočítal 9 sekúnd. Ako ďaleko je búrka?",
      options: ["9 kilometrov", "3 kilometre", "90 metrov"],
      correct: 1,
      why: "Sekundy vydelíš tromi: 9 : 3 = 3 kilometre. Búrka je blízko, hneď choď dnu.",
      tone: "info",
    },
    {
      q: "Kedy je bezpečné vrátiť sa von po búrke?",
      options: ["Hneď, keď prestane pršať", "Asi 30 minút po poslednom hrome", "Keď zbadám dúhu"],
      correct: 1,
      why: "Blesk môže udrieť aj z odchádzajúceho mraku. Počkaj približne pol hodiny po poslednom hrmení.",
      tone: "safe",
    },
    {
      q: "Kamarát počas búrky chce ísť na balkón fotiť blesky. Čo mu povieš?",
      options: [
        "Že mu podržím telefón",
        "Že to nie je bezpečné a nech ostane v izbe",
        "Že nech ide, ale rýchlo",
      ],
      correct: 1,
      why: "Na balkóne si nechránený. Blesky si odfoť radšej z okna, alebo si ich pozri na mape bleskov.",
      tone: "safe",
    },
  ],
  dazd: [
    {
      q: "Z čoho je mrak?",
      options: ["Z vaty", "Z maličkých kvapôčok vody a ľadu", "Z dymu"],
      correct: 1,
      why: "Mrak tvoria drobné kvapôčky vody a kryštáliky ľadu.",
      tone: "info",
    },
    {
      q: "Odkiaľ sa voda dostane do mraku?",
      options: ["Vyparí sa zo zeme a z riek", "Prinesú ju vtáky", "Vyrobí ju vietor"],
      correct: 0,
      why: "Slnko odparí vodu, tá stúpa hore a vytvorí mrak.",
      tone: "info",
    },
    {
      q: "Prívalový dážď znamená…",
      options: ["Jemné mrholenie celý deň", "Veľmi veľa vody za krátky čas", "Dážď v zime"],
      correct: 1,
      why: "Prívalový dážď spadne rýchlo a voda sa nestihne vsiaknuť — vtedy vznikajú záplavy.",
      tone: "info",
    },
    {
      q: "Prší veľmi silno a v podchode stojí voda. Čo urobíš?",
      options: ["Prejdem rýchlo cez vodu", "Nájdem inú cestu", "Skúsim, aká je hlboká"],
      correct: 1,
      why: "Pod vodou môže byť otvorený kanál alebo hlboká jama. Nikdy do nej nevstupuj.",
      tone: "danger",
    },
    {
      q: "Potok pri ihrisku sa rozvodnil a je hnedý. Čo urobíš?",
      options: [
        "Pustím do neho papierovú loďku",
        "Odídem ďalej od brehu",
        "Prebrodím sa na druhú stranu",
      ],
      correct: 1,
      why: "Rozvodnený potok má silný prúd a podmytý breh. Drž sa ďaleko.",
      tone: "danger",
    },
    {
      q: "Prečo je nebezpečné hrať sa pri kanáloch, keď silno prší?",
      options: [
        "Lebo je tam smrad",
        "Lebo voda ťa môže strhnúť dovnútra",
        "Lebo je tam veľa listov",
      ],
      correct: 1,
      why: "Do kanála sa valí veľa vody. Mreža môže chýbať a prúd je silnejší, ako vyzerá.",
      tone: "danger",
    },
    {
      q: "Doma vidíš, že voda vteká do pivnice. Čo je správne?",
      options: [
        "Idem to vytrieť sám",
        "Hneď to poviem dospelému",
        "Zapnem tam svetlo a pozriem sa",
      ],
      correct: 1,
      why: "Do zatopenej pivnice nechoď — voda a elektrina sú spolu veľmi nebezpečné. Zavolaj dospelého.",
      tone: "safe",
    },
    {
      q: "Čo si obliecť, keď ideš v daždi do školy (a neblýska sa)?",
      options: [
        "Pršiplášť a topánky, ktoré nepremoknú",
        "Sandále",
        "Iba tričko, veď rýchlo uschne",
      ],
      correct: 0,
      why: "V mokrom oblečení rýchlo prechladneš. Pršiplášť je lepší ako dáždnik, keď fúka.",
      tone: "safe",
    },
    {
      q: "Ideš na bicykli a spustí sa lejak. Čo urobíš?",
      options: [
        "Šliapnem rýchlejšie",
        "Spomalím a počkám v suchu, prehánka väčšinou rýchlo prejde",
        "Pôjdem stredom cesty",
      ],
      correct: 1,
      why: "Mokrá cesta kĺže a v daždi ťa vodiči zle vidia. Bezpečnejšie je počkať.",
      tone: "safe",
    },
    {
      q: "Kam sa voda po daždi vráti?",
      options: ["Zmizne navždy", "Do riek, morí a späť do mrakov", "Vypije ju slnko"],
      correct: 1,
      why: "Voda chodí dokola — to je kolobeh vody. Je to stále tá istá voda ako pred miliónmi rokov.",
      tone: "info",
    },
  ],
  vietor: [
    {
      q: "Čo je vietor?",
      options: ["Vzduch, ktorý sa presúva", "Dych oblakov", "Studená voda vo vzduchu"],
      correct: 0,
      why: "Vietor je jednoducho vzduch v pohybe.",
      tone: "info",
    },
    {
      q: "Ako sa volá krátke silné zafúkanie?",
      options: ["Náraz vetra", "Prehánka", "Fujavica"],
      correct: 0,
      why: "Krátke zosilnenie vetra sa volá náraz vetra.",
      tone: "info",
    },
    {
      q: "Vonku je víchrica. Kadiaľ pôjdeš domov?",
      options: ["Skratkou cez park", "Po chodníku ďalej od stromov", "Popri lešení"],
      correct: 1,
      why: "Stromy, konáre a lešenie sú pri silnom vetre najnebezpečnejšie.",
      tone: "danger",
    },
    {
      q: "Našiel si na zemi spadnutý elektrický drôt. Čo urobíš?",
      options: ["Odhodím ho palicou", "Nedotknem sa ho a poviem to dospelému", "Preskočím ho"],
      correct: 1,
      why: "Spadnutý drôt môže byť pod prúdom. Drž sa ďaleko a zavolaj pomoc.",
      tone: "danger",
    },
    {
      q: "Kde sa pri silnom vetre určite nebudeš hrať?",
      options: ["V izbe", "Pod veľkou reklamnou tabuľou", "V telocvični"],
      correct: 1,
      why: "Tabule, plechy a strešné škridly vietor odtrhne a padajú dole.",
      tone: "danger",
    },
    {
      q: "Čo pomôžeš doma urobiť, keď hlásia víchricu?",
      options: [
        "Otvorím okná, nech to prefúkne",
        "Odložíme z balkóna kvetináče a ľahké veci",
        "Vyvesím vlajku na balkón",
      ],
      correct: 1,
      why: "Všetko ľahké sa vo vetre zmení na lietajúci predmet. Treba to upratať dnu.",
      tone: "safe",
    },
    {
      q: "Prečo sa nemá púšťať šarkan pri elektrickom vedení?",
      options: [
        "Lebo je to nudné",
        "Lebo šnúrka môže viesť prúd a je to smrteľné",
        "Lebo šarkan zle lieta",
      ],
      correct: 1,
      why: "Mokrá šnúrka vedie elektrinu. Šarkan púšťaj na voľnej lúke ďaleko od drôtov.",
      tone: "danger",
    },
    {
      q: "Ideš do lesa a hlásia silný vietor. Čo je najlepšie?",
      options: ["Ísť, ale rýchlo", "Výlet odložiť na iný deň", "Ísť a schovať sa pod veľký smrek"],
      correct: 1,
      why: "V lese padajú konáre a celé stromy. Pri víchrici do lesa nechoď.",
      tone: "safe",
    },
    {
      q: "Ako chodíš pri silnom vetre?",
      options: ["Pomaly, pevne a stredom chodníka", "Bežím a skáčem", "Držím sa plota"],
      correct: 0,
      why: "Náraz vetra ťa môže zhodiť. Choď pokojne a ďalej od plotov, striech a stromov.",
      tone: "safe",
    },
    {
      q: "Vietor 20 km/h ti rozstrapatí vlasy. Čo dokáže vietor 100 km/h?",
      options: ["Nič zvláštne", "Lámať stromy a odtrhnúť strechu", "Len zafúkať do okna"],
      correct: 1,
      why: "Nad 90 km/h už vietor láme stromy a poškodzuje strechy. Vtedy patríš dnu.",
      tone: "info",
    },
  ],
  krupy: [
    {
      q: "Čo sú krúpy?",
      options: [
        "Kúsky ľadu z búrkového mraku",
        "Zmrznutý sneh z ulice",
        "Kamienky, ktoré zdvihol vietor",
      ],
      correct: 0,
      why: "Krúpy vznikajú v búrkovom mraku, kde kvapka postupne primŕza do ľadovej guľky.",
      tone: "info",
    },
    {
      q: "Prečo má krúpa vrstvy ako cibuľa?",
      options: [
        "Lebo sa vozí v mraku hore-dole a stále primŕza",
        "Lebo ju niekto nabalil",
        "Lebo prechádza cez sedem mrakov",
      ],
      correct: 0,
      why: "Každé kolečko v mraku pridá jednu vrstvu ľadu.",
      tone: "info",
    },
    {
      q: "Začnú padať krúpy a si na ihrisku. Čo urobíš ako prvé?",
      options: ["Zbieram ich do vrecka", "Bežím do budovy a chránim si hlavu", "Fotím ich"],
      correct: 1,
      why: "Krúpy padajú veľmi rýchlo a bolí to. Hlava je najdôležitejšia — chráň si ju a bež do úkrytu.",
      tone: "safe",
    },
    {
      q: "Kam sa počas krupobitia NEschováš?",
      options: ["Pod sklenený prístrešok", "Do školy", "Do auta"],
      correct: 0,
      why: "Sklo a plastové prístrešky krúpy rozbijú a črepiny padajú dole.",
      tone: "danger",
    },
    {
      q: "Si doma a búchajú krúpy do okna. Čo urobíš?",
      options: [
        "Prilepím si nos na sklo",
        "Odstúpim od okna a zatiahnem roletu",
        "Otvorím okno a chytím jednu",
      ],
      correct: 1,
      why: "Veľké krúpy dokážu sklo rozbiť. Od okien treba odstúpiť.",
      tone: "safe",
    },
    {
      q: "Na čom spoznáš, že môžu prísť krúpy?",
      options: ["Na jasnej oblohe", "Na tmavom búrkovom mraku a hrmení", "Na hmle"],
      correct: 1,
      why: "Krúpy padajú iba z búrkových mrakov — tie sú tmavé, vysoké a hrmí z nich.",
      tone: "info",
    },
    {
      q: "Po krupobití je zem posiata ľadom. Na čo dáš pozor?",
      options: ["Na klzkú zem", "Na nič, ľad nekĺže", "Na to, aby som sa neopálil"],
      correct: 0,
      why: "Vrstva krúp kĺže ako v zime — ľahko sa pošmykneš.",
      tone: "safe",
    },
    {
      q: "Idete s rodičmi autom a začnú padať veľké krúpy. Čo je bezpečné?",
      options: [
        "Zastaviť na bezpečnom mieste a ostať v aute",
        "Vystúpiť a pozerať sa",
        "Ísť rýchlejšie, nech to prejdeme",
      ],
      correct: 0,
      why: "Auto je dobrý úkryt. Vodič zastaví, kým nie je vidieť, a von sa nechodí.",
      tone: "safe",
    },
    {
      q: "Aké najväčšie krúpy vedia padať?",
      options: ["Ako makové zrnko", "Ako pomaranč", "Ako futbalová lopta u nás bežne"],
      correct: 1,
      why: "Najväčšie krúpy na svete mali veľkosť pomaranča. Aj krúpa ako orech dokáže ublížiť.",
      tone: "info",
    },
    {
      q: "Kamarát ťa počas krupobitia volá von zbierať krúpy. Čo urobíš?",
      options: ["Pôjdem, je to zábava", "Počkáme, kým prestanú padať", "Pôjdem, ale bez čiapky"],
      correct: 1,
      why: "Kým padajú, si vonku v nebezpečenstve. Pozbierať ich môžeš potom.",
      tone: "safe",
    },
  ],
  "sneh-mraz": [
    {
      q: "Ako vzniká snehová vločka?",
      options: [
        "Vo veľmi studenom mraku para hneď primŕza na kryštálik ľadu",
        "Zamrzne dažďová kvapka na zemi",
        "Vyrobí ju vietor z prachu",
      ],
      correct: 0,
      why: "Vo výške pri mraze sa para mení priamo na ľadové kryštáliky — z nich je vločka.",
      tone: "info",
    },
    {
      q: "Prečo sa v zime obliekame do viacerých vrstiev?",
      options: [
        "Aby sme boli hrubší",
        "Medzi vrstvami je vzduch, ktorý hreje",
        "Aby sme sa ťažšie hýbali",
      ],
      correct: 1,
      why: "Vzduch medzi vrstvami je najlepšia deka. Tri tenké vrstvy hrejú lepšie ako jedna hrubá.",
      tone: "info",
    },
    {
      q: "Vidíš zamrznutý rybník a na ňom deti. Čo urobíš?",
      options: ["Pôjdem tiež", "Nevkročím na ľad a poviem to dospelému", "Vyskúšam, či ľad drží"],
      correct: 1,
      why: "Nikdy nevieš, kde je ľad tenký. Na zamrznutú vodu sa nikdy nechodí.",
      tone: "danger",
    },
    {
      q: "Prečo je nebezpečné chodiť popod strechy po snežení?",
      options: ["Môže spadnúť sneh a cencúle", "Lebo je tam tma", "Lebo tam býva pes"],
      correct: 0,
      why: "Ťažký sneh a ľadové cencúle padajú zo strechy bez varovania. Choď ďalej od budovy.",
      tone: "danger",
    },
    {
      q: "Čo je omrznutie?",
      options: [
        "Keď od mrazu prestane cítiť prsty, uši alebo nos",
        "Keď ťa oblečie zima",
        "Keď máš studené jedlo",
      ],
      correct: 0,
      why: "Bledá koža a strata citu sú signál: hneď do tepla a povedať to dospelému.",
      tone: "safe",
    },
    {
      q: "Sánkovať sa budeš najbezpečnejšie…",
      options: ["Na kopci pri ceste", "Na kopci ďaleko od cesty a stromov", "V zákrute cesty"],
      correct: 1,
      why: "Sánky sa nedajú zabrzdiť. Vyber si svah, ktorý nekončí na ceste ani pri strome.",
      tone: "safe",
    },
    {
      q: "Čo je poľadovica?",
      options: ["Tenká vrstva ľadu na chodníku a ceste", "Sneh na streche", "Hustá hmla"],
      correct: 0,
      why: "Poľadovica je priehľadná a takmer ju nevidno — chodí sa krátkymi krokmi a opatrne.",
      tone: "info",
    },
    {
      q: "Ideš v zime von. Čo si nezabudneš?",
      options: ["Čiapku, rukavice a nepremokavé topánky", "Slnečník", "Sandále"],
      correct: 0,
      why: "Najviac tepla stráca nechránená hlava a ruky.",
      tone: "safe",
    },
    {
      q: "V zime sa stmieva skoro. Čo ti pomôže na ceste domov?",
      options: ["Tmavá bunda", "Reflexné prvky alebo svetielko", "Kapucňa cez oči"],
      correct: 1,
      why: "S reflexnými prvkami ťa vodič uvidí niekoľkokrát skôr.",
      tone: "safe",
    },
    {
      q: "Aké sú dve rovnaké snehové vločky?",
      options: [
        "Všetky sú rovnaké",
        "Žiadne dve nie sú úplne rovnaké",
        "Rovnaké sú tie z jedného mraku",
      ],
      correct: 1,
      why: "Každá vločka rástla inou cestou cez mrak, preto má vlastný tvar.",
      tone: "info",
    },
  ],
  horucava: [
    {
      q: "Prečo je v lete horúco?",
      options: [
        "Slnko svieti na našu časť Zeme strmšie a dlhšie",
        "Slnko je bližšie ako v zime na dosah",
        "Lebo je viac mrakov",
      ],
      correct: 0,
      why: "V lete sú lúče strmšie a deň dlhší, tak sa zem viac zohreje.",
      tone: "info",
    },
    {
      q: "Čo je najdôležitejšie v horúčave?",
      options: ["Piť vodu po celý deň", "Piť sladenú kolu", "Nepiť, aby sa nechcelo na WC"],
      correct: 0,
      why: "Telo sa chladí potením a vodu treba dopĺňať skôr, než dostaneš smäd.",
      tone: "safe",
    },
    {
      q: "Kedy je slnko najsilnejšie?",
      options: ["Ráno o 8:00", "Medzi 11:00 a 15:00", "Večer o 19:00"],
      correct: 1,
      why: "Cez obed sa radšej hraj v tieni — vtedy sa spáliš najrýchlejšie.",
      tone: "info",
    },
    {
      q: "Čo ťa ochráni pred spálením?",
      options: [
        "Krém s ochranným faktorom, čiapka a tričko",
        "Iba voda",
        "Nič, opálenie je zdravé",
      ],
      correct: 0,
      why: "Spálenie je popálenina od slnka. Krém, čiapka a tieň sú najlepšia ochrana.",
      tone: "safe",
    },
    {
      q: "V zaparkovanom aute na slnku môže byť…",
      options: ["Príjemne chladno", "Aj cez 50 °C a je to životu nebezpečné", "Rovnako ako vonku"],
      correct: 1,
      why: "V aute sa vzduch zohreje veľmi rýchlo. Nikdy tam nezostávaj — ani so psom.",
      tone: "danger",
    },
    {
      q: "Bolí ťa hlava, si slabý a je ti nevoľno po dlhom slnku. Čo je správne?",
      options: [
        "Ísť do tieňa, piť vodu a povedať to dospelému",
        "Ešte si zabehať",
        "Ľahnúť si ďalej na slnko",
      ],
      correct: 0,
      why: "Toto sú príznaky prehriatia. Tieň, voda a dospelý — hneď.",
      tone: "danger",
    },
    {
      q: "Kúpeš sa iba tam, kde…",
      options: [
        "Je hlboko a nikto nie je",
        "Je dospelý a je to povolené miesto",
        "Je najsilnejší prúd",
      ],
      correct: 1,
      why: "Do neznámej vody sa neskáče a nikdy sa nekúpeš sám.",
      tone: "safe",
    },
    {
      q: "Ako si doma udržíš chlad?",
      options: [
        "Ráno vyvetrať a cez deň zatiahnuť rolety",
        "Celý deň otvorené okná na slnečnej strane",
        "Zapnúť rúru",
      ],
      correct: 0,
      why: "Vetrá sa ráno a večer, cez deň sa horúčava zaclonením drží vonku.",
      tone: "safe",
    },
    {
      q: "Čo je horúčavou najviac ohrozené?",
      options: ["Malé deti a starí ľudia", "Iba športovci", "Nikto"],
      correct: 0,
      why: "Ich telo sa chladí ťažšie. Skontroluj babku či susedu, či majú vodu.",
      tone: "info",
    },
    {
      q: "Prečo býva v meste teplejšie ako na dedine?",
      options: [
        "Betón a asfalt sa zohrejú a dlho hrejú",
        "Lebo je tam viac ľudí",
        "Lebo tam svieti iné slnko",
      ],
      correct: 0,
      why: "Mesto je tepelný ostrov — tvrdé povrchy sálajú teplo ešte aj v noci.",
      tone: "info",
    },
  ],
  hmla: [
    {
      q: "Čo je hmla?",
      options: ["Mrak, ktorý leží pri zemi", "Dym z komínov", "Prach vo vzduchu"],
      correct: 0,
      why: "Hmla je vlastne mrak z drobných kvapôčok, len je priamo pri zemi.",
      tone: "info",
    },
    {
      q: "Kedy najčastejšie vzniká hmla?",
      options: ["Za pokojnej chladnej noci a nad ránom", "Napoludnie v horúčave", "Počas víchrice"],
      correct: 0,
      why: "V noci sa vzduch pri zemi ochladí a para sa zmení na kvapôčky.",
      tone: "info",
    },
    {
      q: "V hmle ťa vodiči…",
      options: ["Vidia rovnako dobre", "Vidia oveľa neskôr", "Vidia lepšie"],
      correct: 1,
      why: "V hustej hmle vodič vidí len pár desiatok metrov. Preto sa oblečieš svetlo a s reflexnými prvkami.",
      tone: "danger",
    },
    {
      q: "Ako prechádzaš cez cestu v hmle?",
      options: [
        "Iba na priechode, zastavím a poriadne sa pozriem",
        "Rýchlo prebehnem hocikde",
        "Počkám, kým hmla zmizne, aj keby to trvalo hodiny",
      ],
      correct: 0,
      why: "V hmle vždy použi priechod, zastav sa a počúvaj aj ušami.",
      tone: "safe",
    },
    {
      q: "Čo ti v hmle najviac pomôže, aby ťa bolo vidieť?",
      options: ["Reflexné prvky a svetlé oblečenie", "Čierna mikina", "Slnečné okuliare"],
      correct: 0,
      why: "Reflexné pásiky odrážajú svetlá áut a vodič ťa uvidí oveľa skôr.",
      tone: "safe",
    },
    {
      q: "Ideš na bicykli a je hmla. Čo je správne?",
      options: [
        "Zapnem svetlá a idem pomaly",
        "Idem bez svetiel, veď je deň",
        "Idem stredom cesty",
      ],
      correct: 0,
      why: "Svetlá a pomalá jazda sú v hmle povinnosť aj cez deň.",
      tone: "safe",
    },
    {
      q: "Prečo je v hmle taká zima, aj keď nemrzne?",
      options: [
        "Vlhký vzduch odoberá telu teplo rýchlejšie",
        "Lebo hmla je zo snehu",
        "Lebo je noc",
      ],
      correct: 0,
      why: "Vo vlhku prechladneš rýchlejšie — obleč si vetrovku.",
      tone: "info",
    },
    {
      q: "Si na výlete v horách a spadne hustá hmla. Čo urobíš?",
      options: [
        "Zostanem s dospelými pri sebe a pôjdeme po značke",
        "Pobehnem napred nájsť cestu",
        "Skratkou dolu svahom",
      ],
      correct: 0,
      why: "V hmle sa v horách ľahko stratíš. Drž sa skupiny a značeného chodníka.",
      tone: "danger",
    },
    {
      q: "Kde býva hmla najčastejšie?",
      options: ["V dolinách a pri riekach", "Na vrcholkoch kopcov vždy", "V púšti"],
      correct: 0,
      why: "Do dolín steká studený vzduch a pri riekach je vlhko — ideálne pre hmlu.",
      tone: "info",
    },
    {
      q: "Kedy sa hmla väčšinou rozplynie?",
      options: ["Keď slnko zohreje vzduch", "Keď zapadne slnko", "Nikdy"],
      correct: 0,
      why: "Slnko vzduch ohreje, kvapôčky sa vyparia a hmla zmizne.",
      tone: "info",
    },
  ],
};

/**
 * Správna odpoveď má byť rovnako často A, B aj C, inak sa dá kvíz uhádnuť.
 * Poradie je pevné, aby sedelo na serveri, v prehliadači aj na vytlačenom liste.
 */
const PLACES = [1, 2, 0, 2, 1, 0, 0, 2, 1];
function placeCorrect<T extends { options: string[]; correct: number }>(q: T, n: number): T {
  const to = PLACES[n % PLACES.length] % q.options.length;
  const options = q.options.filter((_, i) => i !== q.correct);
  options.splice(to, 0, q.options[q.correct]);
  return { ...q, options, correct: to };
}

export const KIDS_QUIZ: Record<string, QuizQuestion[]> = Object.fromEntries(
  Object.entries({ ...KIDS_QUIZ_DATA, ...NEW_KIDS_QUIZ }).map(([slug, questions], topicIndex) => [
    slug,
    questions.map((question, index) => ({
      ...placeCorrect(question, topicIndex * 2 + index),
      topic: slug,
      image: KIDS_QUIZ_IMAGES[slug]?.[index] ?? "",
      imageAlt: `Obrázková ilustrácia k otázke: ${question.q}`,
    })),
  ]),
);

export function getQuiz(slug: string): QuizQuestion[] {
  return KIDS_QUIZ[slug] ?? [];
}

export const ALL_KIDS_QUESTIONS: QuizQuestion[] = Object.values(KIDS_QUIZ).flat();

/** Zamieša otázky podľa čísla (rovnaké číslo = rovnaké poradie) a vyberie prvých `count`. */
export function pickQuestions(questions: QuizQuestion[], count: number, seed: number) {
  let s = seed >>> 0;
  // mulberry32 – aj susedné čísla dajú úplne iné poradie
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const a = [...questions];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}

/** Koľko otázok si možno vybrať vo veľkom kvíze a v kvíze pre triedu. */
export const QUIZ_LENGTHS = [10, 20, ALL_KIDS_QUESTIONS.length];
