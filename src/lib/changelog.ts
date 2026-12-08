/** Identifikátor buildu – mení sa automaticky pri každom nasadení. */
export const BUILD_ID: string =
  typeof __SWS_BUILD_ID__ === "string" ? __SWS_BUILD_ID__ : "dev";

export type ChangelogEntry = {
  version: string;
  date: string;
  items: string[];
};

/** Novinky zobrazované v paneli aktualizácie (najnovšie hore). */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2026.12.08-16",
    date: "8. 12. 2026",
    items: [
      "Profil je prehľadnejší – rozdelený na záložky Moje miesta, Upozornenia a Účet.",
      "V profile si teraz zmeníš heslo aj e-mail a ak chceš, môžeš svoj účet natrvalo zmazať.",
    ],
  },
  {
    version: "2026.12.08-15",
    date: "8. 12. 2026",
    items: [
      "Na počítači pribudli vpravo dole tlačidlá Nahlásiť jav a Nahlásiť chybu.",
    ],
  },
  {
    version: "2026.12.08-14",
    date: "8. 12. 2026",
    items: [
      "Na mobile je späť spodná lišta: Kontakt, tlačidlo + na nové hlásenie a Nahlásiť chybu.",
      "Pribudol formulár Nahlásiť chybu – ak na webe niečo nefunguje, daj nám vedieť. Nájdeš ho aj v pätičke a na stránke Kontakt.",
    ],
  },
  {
    version: "2026.12.08-13",
    date: "8. 12. 2026",
    items: [
      "Opravené počítanie bleskov na úvodnej stránke: „Blesky dnes“ aj živý pás už rátajú len blesky v okresoch zvolenej krajiny, nie búrky za hranicami.",
    ],
  },
  {
    version: "2026.12.08-12",
    date: "8. 12. 2026",
    items: [
      "Flash správy sa zobrazujú podľa zvolenej krajiny – na Slovensku len slovenské, v Česku len české atď. Flash správy pribudli aj na stránkach Česka, Rakúska, Poľska a Maďarska.",
      "Viac búrok naraz v jednej krajine príde ako jedna flash správa so zoznamom miest namiesto niekoľkých samostatných.",
    ],
  },
  {
    version: "2026.12.08-11",
    date: "8. 12. 2026",
    items: [
      "Na úvodnej stránke pribudne aj predpoveď snehu od chalanov z SWS – mapa s očakávanou výškou novej snehovej pokrývky.",
    ],
  },
  {
    version: "2026.12.08-10",
    date: "8. 12. 2026",
    items: [
      "Mráz sa už automaticky nepridáva do mapy hlásení. Upozornenie na mráz ti príde do telefónu, ak ho máš v profile zapnuté.",
    ],
  },
  {
    version: "2026.12.08-9",
    date: "8. 12. 2026",
    items: [
      "Viac upozornení naraz (napr. búrky v dvoch okresoch) sa v telefóne už navzájom neprepíše – každé zazvoní a ostane v zozname.",
      "Upozornenia na počasie prídu hneď aj do telefónu v úspornom režime.",
      "Keď búrka zosilnie na silnú, príde nové upozornenie „Silná búrka“.",
      "Viac hlásení toho istého javu z okresu za krátky čas = jedno upozornenie, nie desať.",
      "Flash news „nebezpečenstvo“ príde aj počas tichých hodín, ak to máš v profile povolené.",
      "Blížiace sa zrážky v zahraničí otvoria mapu zrážok danej krajiny.",
      "Po odhlásení už zariadenie nedostáva upozornenia určené pre tvoj účet.",
      "Upozornenia spoľahlivo dostanú všetci prihlásení odberatelia, aj keď ich je veľa.",
      "Silný vietor na horských vrcholoch (Chopok, Lomnický štít, Sněžka…) už neposiela upozornenia do dolín – na mape ostáva.",
      "Upozornenia SWS: keď chalani z SWS zvýšia stupeň v okrese, príde nové upozornenie. Počas tichých hodín prídu len najvyššie stupne.",
      "Flash news prídu do telefónu hneď, aj v úspornom režime.",
      "Upozornenia z hlásení posielajú len hlásenia prihlásených používateľov.",
      "Ak zapnuté upozornenia na serveri vypadnú, pri ďalšej návšteve stránky sa samy obnovia.",
    ],
  },
  {
    version: "2026.12.08-8",
    date: "8. 12. 2026",
    items: [
      "Push upozornenia do telefónu dostávajú len registrovaní používatelia – podľa okresu a nastavení v profile. Bez prihlásenia ťa tlačidlo zapnutia upozornení presmeruje na prihlásenie.",
    ],
  },
  {
    version: "2026.12.08-7",
    date: "8. 12. 2026",
    items: [
      "Obľúbené miesta v Česku, Rakúsku, Poľsku a Maďarsku dostávajú upozornenia zo správneho okresu – aj miesta uložené skôr.",
      "Upozornenia pre obce okresu Košice - okolie chodia správne.",
      "Silný vietor: keď nárazy zosilnejú nad 72 km/h, upozornenie príde, aj keď už bol v okrese zaznamenaný slabší vietor.",
      "Po prihlásení sa zapnuté upozornenia v zariadení riadia nastavením v profile.",
      "Upozornenia SWS na dážď, sneh, mrznúci dážď a poľadovicu prídu aj zo susedných okresov a aj bez prihlásenia.",
      "Za vlastné hlásenie ti už nepríde push.",
    ],
  },
  {
    version: "2026.12.08-6",
    date: "8. 12. 2026",
    items: [
      "Upozornenie na mráz príde hneď, keď teplota pri zemi klesne na prah – nečaká na ďalší pokles. Okresy bez stanice SHMÚ (napr. Bytča, Galanta, Levoča) dostanú upozornenie podľa stanice v susednom okrese.",
      "Upozornenie na blížiace sa zrážky sleduje celé územie okresu, nie len jeho stred, a príde aj vtedy, keď zrážky začínajú o pár minút.",
      "Blížiace sa zrážky v Česku, Rakúsku, Poľsku a Maďarsku chodia aj bez zapnutých upozornení na hlásenia.",
    ],
  },
  {
    version: "2026.12.08-5",
    date: "8. 12. 2026",
    items: [
      "Stiahnutý obrázok mapy ukáže presne ten výrez, ktorý máš priblížený. Bez priblíženia ostáva celé územie ako doteraz.",
    ],
  },
  {
    version: "2026.12.08-4",
    date: "8. 12. 2026",
    items: [
      "Všetky mapy sa dajú približovať tlačidlami +/−, prstami aj dvojklikom – aj bez celej obrazovky. Pri priblížení ostanú hranice okresov ostré.",
      "Tlačidlo na celú obrazovku majú aj družica, radar Európa, výškové mapy, denné extrémy a mapa upozornení.",
    ],
  },
  {
    version: "2026.12.08-3",
    date: "8. 12. 2026",
    items: [
      "Flash news o búrke alebo silnom vetre v Česku, Rakúsku, Poľsku či Maďarsku má tlačidlo „Ukázať na mape“, ktoré otvorí mapu bleskov alebo vetra tej krajiny – aj keď je búrka mimo výrezu Slovensko a okolie.",
    ],
  },
  {
    version: "2026.12.08-2",
    date: "8. 12. 2026",
    items: [
      "Stiahnutý obrázok blesku, vetra, teploty a družice ukazuje Slovensko a okolie, ak máš tento výrez zapnutý.",
      "Družica: výrez Slovensko a okolie vyplní celú šírku mapy aj na počítači.",
      "Zrážky ukazujú opäť len Slovensko.",
    ],
  },
  {
    version: "2026.12.08-1",
    date: "8. 12. 2026",
    items: [
      "Hlásenia: nové javy Mrznúci dážď a Zmrznutý dážď.",
      "Družica, blesky, teplota, zrážky a vietor majú prepínač Slovensko / Slovensko a okolie ako radar. V okolí pribudnú výboje, zrážky a stanice z Česka, Rakúska, Poľska a Maďarska. Výber si web zapamätá.",
      "Mapy sa samy prispôsobia veľkosti obrazovky aj po otočení mobilu a na mobile majú vyšší rámik.",
    ],
  },
  {
    version: "2026.12.07-16",
    date: "7. 12. 2026",
    items: [
      "Rýchle hlásenie na mape: odkaz na rozšírené hlásenie už nesľubuje fotku – formulár ponúka intenzitu a popis.",
    ],
  },
  {
    version: "2026.12.07-15",
    date: "7. 12. 2026",
    items: [
      "Družica: stiahnutý obrázok ukazuje celé územie a obsahuje legendu zvolenej snímky.",
    ],
  },
  {
    version: "2026.12.07-14",
    date: "7. 12. 2026",
    items: [
      "Mobil: tlačidlo „+“ na pridanie hlásenia je späť v strede dole na každej stránke – menšie a rovno otvorí formulár.",
      "Družica: snímku si môžeš stiahnuť ako obrázok (pre Facebook aj Instagram Story).",
    ],
  },
  {
    version: "2026.12.07-13",
    date: "7. 12. 2026",
    items: [
      "Upozornenia na búrky, vietor a hlásenia chodia z okresov všetkých tvojich obľúbených miest aj z ich susedných okresov – nielen z okolia domovského okresu.",
      "Upozornenie na blížiace sa zrážky v Česku, Rakúsku, Poľsku a Maďarsku teraz sleduje aj obľúbené miesta.",
    ],
  },
  {
    version: "2026.12.07-12",
    date: "7. 12. 2026",
    items: [
      "Opravené písmená s diakritikou (napr. „Č“) v náhľadoch pri zdieľaní, hlavne v sekcii pre deti.",
    ],
  },
  {
    version: "2026.12.07-11",
    date: "7. 12. 2026",
    items: [
      "Zdieľaná predpoveď má nový náhľad v štýle webu s názvom a dátumom predpovede; zoznam predpovedí ukazuje vždy dnešný dátum.",
    ],
  },
  {
    version: "2026.12.07-10",
    date: "7. 12. 2026",
    items: [
      "Vlastný náhľad pri zdieľaní má teraz každá podstránka – aj kontakt, návod, mapová konzola, chat, stránky pre Česko, Rakúsko, Poľsko a Maďarsko či kvízy a pracovné listy pre deti.",
      "V názve a popise webu používame slovo „upozornenia“ (výstrahy vydáva len SHMÚ).",
    ],
  },
  {
    version: "2026.12.07-9",
    date: "7. 12. 2026",
    items: [
      "Nové náhľady pri zdieľaní odkazov: každá sekcia (radar, teplota, vietor, blesky, predpovede…) aj každá téma pre deti má vlastný obrázok.",
      "Náhľady sú v správnom rozmere 1200×630 a malé, takže sa zobrazia aj vo WhatsAppe a Messengeri.",
    ],
  },
  {
    version: "2026.12.07-8",
    date: "7. 12. 2026",
    items: [
      "Pracovné listy: nová úloha „Je to správne?“ s jasnými tvrdeniami ku každej téme (predtým boli správne rady omylom označené ako nesprávne).",
      "Kvízy nových tém: správna odpoveď už nie je vždy na prvom mieste.",
    ],
  },
  {
    version: "2026.12.07-7",
    date: "7. 12. 2026",
    items: [
      "Pre deti: nový svetlý a farebný vzhľad, každá téma má vlastnú farbu a obrázkové kroky.",
      "Pre deti: 4 nové témy – Oblaky, Blesk a hrom, Dúha a Povodne, každá s kvízom.",
      "Pre deti: pokrok a odznaky, diplom na stiahnutie, predčítanie textu a otázok nahlas.",
      "Pre deti: „Aké je počasie teraz?“ s radou, čo si obliecť, a zobrazenie platného upozornenia SWS.",
      "Kvíz: konfety a zvuky (dajú sa vypnúť), väčšie tlačidlá a ukážka správnej odpovede.",
      "Pre učiteľky: pracovný list na tlač ku každej téme a kvíz pre celú triedu na tabuľu.",
    ],
  },
  {
    version: "2026.12.07-6",
    date: "7. 12. 2026",
    items: [
      "Úvod: „Tu a teraz“ a „Moje počasie“ sú spojené do jednej karty „Počasie pri tebe“.",
      "Teploty všade v rovnakom tvare (napr. 12,4 °C); horské stanice sa už nezobrazujú v lište najteplejších/najchladnejších.",
      "Prehľadnejšie menu: Počasie (vrátane výškových máp a radaru Európa), Komunita a Viac.",
      "Mapové stránky (Družica, Blesky, Hlásenia) majú rovnaké rozloženie ako Radar, Zrážky a Vietor.",
      "Jednoduchšia pätička: len Právne, Kontakt a sociálne siete.",
    ],
  },
  {
    version: "2026.12.07-5",
    date: "7. 12. 2026",
    items: ["Mobil: prepínač tmavý/svetlý režim a obnovenie stránky sú opäť priamo v hlavičke."],
  },
  {
    version: "2026.12.07-4",
    date: "7. 12. 2026",
    items: ["Mobil: bez spodnej lišty a bez dlaždíc máp v menu – mapy sú vždy v lište hore."],
  },
  {
    version: "2026.12.07-3",
    date: "7. 12. 2026",
    items: ["Nové poradie máp v lište: Družica, Radar, Teplota, Zrážky, Vietor, Blesky, Hlásenia."],
  },
  {
    version: "2026.12.07-2",
    date: "7. 12. 2026",
    items: ["Radar: prepínač „Slovensko a okolie“ – zrážky 100–250 km za hranicami, aj na stiahnutie ako obrázok."],
  },
  {
    version: "2026.12.07-1",
    date: "7. 12. 2026",
    items: [
      "Družica: nový pohľad Mikrofyzika – cez deň každých 5 minút, v noci hmla a nízka oblačnosť.",
      "Družica ukazuje vždy najnovšiu dostupnú snímku z EUMETSAT.",
    ],
  },
  {
    version: "2026.12.06-9",
    date: "6. 12. 2026",
    items: [
      "Rýchlejšia úvodná stránka – obsah pri načítaní už neposkakuje.",
      "Web je len po slovensky, mapa „SK a okolie“ bola zrušená.",
    ],
  },
  {
    version: "2026.12.06-8",
    date: "6. 12. 2026",
    items: ["Menej falošných upozornení na blížiace sa zrážky – radarový šum sa už nepočíta."],
  },
  {
    version: "2026.12.06-7",
    date: "6. 12. 2026",
    items: ["Družica: legenda farieb pre farebný, infračervený aj búrkový pohľad."],
  },
  {
    version: "2026.12.06-6",
    date: "6. 12. 2026",
    items: ["Družica aj pre Česko, Rakúsko, Poľsko a Maďarsko – s okresmi danej krajiny."],
  },
  {
    version: "2026.12.06-5",
    date: "6. 12. 2026",
    items: ["V lište máp pribudli Družica a Teplota – aj na mobile."],
  },
  {
    version: "2026.12.06-4",
    date: "6. 12. 2026",
    items: [
      "Nová mapa Družica – snímky Meteosat každých 10 minút: farebný, infračervený a búrkový pohľad s animáciou.",
    ],
  },
  {
    version: "2026.12.06-3",
    date: "6. 12. 2026",
    items: [
      "Astronómia počíta pre tvoj okres z profilu, na výber sú všetky okresy aj „Moja poloha“ a voľba sa zapamätá.",
    ],
  },
  {
    version: "2026.12.06-2",
    date: "6. 12. 2026",
    items: [
      "Nový, prehľadnejší návod – začni za 3 kroky, čo kde nájdeš, upozornenia a časté otázky.",
    ],
  },
  {
    version: "2026.12.06-1",
    date: "6. 12. 2026",
    items: [
      "Nové upozornenie „Hrozba mrazu“ – zapneš si ho v profile pre svoj okres.",
      "Upozornenie na blížiace sa zrážky počíta radar a zrážkomerné stanice SHMÚ – aj pre obľúbené miesta.",
      "Snehová pokrývka: hlásenia s fotkami, merania SHMÚ, mapa a obrázky na stiahnutie.",
      "Upozornenia SWS po okresoch vrátane mrznúceho dažďa a poľadovice.",
      "Mapy na mobile: väčšie, prehľadnejšie štítky a detail v spodnom paneli.",
      "Aplikácia pre Android s push upozorneniami.",
    ],
  },
  {
    version: "2026.09.07-1",
    date: "7. 9. 2026",
    items: [
      "Nové hlásenie „Mráz“ vrátane automatického vyznačenia pri teplote pod 0 °C.",
      "Prehľad okresov: presnejšie nárazy vetra a teplota vzduchu z najbližšej stanice.",
      "Denné rekordy počítame z reálnych meraní, blesky len pre územie Slovenska.",
      "Vzdelávacia sekcia pre deti s teóriou, kvízmi a ilustráciami.",
      "Upratané ovládanie máp na mobile a menšia úvodná sekcia.",
    ],
  },
  {
    version: "2026.08.12-1",
    date: "12. 8. 2026",
    items: [
      "Detail stanice na mobile: viditeľný názov aj tlačidlo zavrieť.",
      "Astronómia (pôvodne Obloha) a sťahovanie obrázkov pre všetkých.",
      "Mapa historických teplôt podľa dní je dostupná len pre administrátorov.",
    ],
  },
  {
    version: "2026.08.09-1",
    date: "9. 8. 2026",
    items: [
      "Nové tlačidlo „Aktualizovať“ – vynúti načítanie najnovšej verzie stránky.",
      "Automatické upozornenie, keď je k dispozícii nová verzia, aj s prehľadom noviniek.",
      "Oprava prekrývania loga a menu na počítači.",
    ],
  },
];

/**
 * Verzia aplikácie = najnovší záznam v CHANGELOG. Každá zmena pre návštevníkov
 * pridá (alebo doplní) záznam navrchu – tým sa zmení verzia, ukáže sa lišta
 * s aktualizáciou a po obnovení okno „Čo je nové“.
 */
export const APP_VERSION: string = CHANGELOG[0]!.version;
