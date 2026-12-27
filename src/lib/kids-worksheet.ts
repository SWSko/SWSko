/**
 * Tvrdenia pre úlohu „Správne alebo nesprávne?“ v pracovnom liste.
 * Každé opisuje, čo dieťa urobí – `ok: true` je správne správanie, `ok: false` nesprávne.
 * (Pravidlá z témy sa sem nehodia: „Nechoď do pivnice“ je správna rada, nie zlé správanie.)
 */
export type WorksheetStatement = { text: string; ok: boolean };

export const WORKSHEET_STATEMENTS: Record<string, WorksheetStatement[]> = {
  oblaky: [
    { text: "Keď kopovité oblaky rýchlo rastú do výšky, dávam pozor, či nepríde búrka.", ok: true },
    { text: "Medzi oblakmi sa pozerám priamo do slnka.", ok: false },
    { text: "Keď sa obloha zatiahne tmavými oblakmi, beriem si bundu alebo dáždnik.", ok: true },
    { text: "Keď sa blíži tmavý oblak a hrmí, zostanem vonku na ihrisku.", ok: false },
    { text: "Pred výletom sa pýtam dospelých na predpoveď počasia.", ok: true },
    { text: "Tmavé oblaky nič neznamenajú, preto si nič na seba neberiem.", ok: false },
  ],
  dazd: [
    { text: "Keď silno prší, počkám v budove, kým dážď zoslabne.", ok: true },
    { text: "Prejdem cez podchod, v ktorom stojí voda.", ok: false },
    { text: "Do dažďa si oblečiem pršiplášť alebo vezmem dáždnik.", ok: true },
    { text: "Hrám sa pri potoku, ktorý sa po daždi rýchlo dvíha.", ok: false },
    { text: "Na ceste v daždi som opatrný, lebo autá horšie brzdia.", ok: true },
    { text: "Skáčem do kanála, z ktorého vyteká voda.", ok: false },
  ],
  burka: [
    { text: "Keď zahrmí, hneď idem do budovy alebo do auta.", ok: true },
    { text: "Počas búrky sa schovám pod osamelý strom.", ok: false },
    { text: "Na kúpalisku pri prvom zahrmení vyjdem z vody.", ok: true },
    { text: "Počas búrky sa idem osprchovať.", ok: false },
    { text: "Doma počas búrky zostanem ďalej od okna.", ok: true },
    { text: "Idem na balkón fotiť blesky.", ok: false },
  ],
  blesk: [
    { text: "Počítam sekundy od blesku po hrom, aby som vedel, ako ďaleko je búrka.", ok: true },
    { text: "Keď počujem hrom, dohrám zápas a až potom idem dnu.", ok: false },
    { text: "Po poslednom hrome počkám aspoň pol hodiny, kým idem von.", ok: true },
    { text: "Počas búrky bežím po lúke s dáždnikom nad hlavou.", ok: false },
    { text: "Počas búrky sa hrám s hračkami, ktoré nemajú kábel.", ok: true },
    { text: "Počas búrky stojím na vrchole kopca, aby som lepšie videl blesky.", ok: false },
  ],
  krupy: [
    { text: "Keď začnú padať krúpy, hneď sa schovám pod strechu.", ok: true },
    { text: "Pri krupobití vybehnem von zachrániť bicykel.", ok: false },
    { text: "Keď sa nemám kam schovať, chránim si hlavu rukami alebo taškou.", ok: true },
    { text: "Pri krupobití sa schovám pod strom.", ok: false },
    { text: "Doma počas krupobitia zostanem ďalej od okien.", ok: true },
    { text: "Zbieram krúpy na ihrisku, kým ešte padajú.", ok: false },
  ],
  vietor: [
    { text: "Pri silnom vetre idem domov cestou ďalej od stromov.", ok: true },
    { text: "Dotknem sa elektrického drôtu, ktorý spadol na zem.", ok: false },
    { text: "Pri víchrici zostanem doma a zatvorím okná.", ok: true },
    { text: "Pri víchrici sa hrám pod lešením alebo pri plote stavby.", ok: false },
    { text: "Spadnutý drôt hneď ohlásim dospelému.", ok: true },
    { text: "Pri silnom vetre púšťam šarkana pri elektrickom vedení.", ok: false },
  ],
  "sneh-mraz": [
    { text: "V zime sa obliekam do viacerých vrstiev.", ok: true },
    { text: "Idem sa korčuľovať na zamrznutý rybník bez dospelého.", ok: false },
    { text: "Na zamrznutom chodníku chodím pomaly a opatrne.", ok: true },
    { text: "Chodím popod strechy, z ktorých visia cencúle.", ok: false },
    { text: "Keď mi je veľmi zima a mám mokré rukavice, idem sa zohriať dnu.", ok: true },
    { text: "Olízem zamrznuté zábradlie.", ok: false },
  ],
  horucava: [
    { text: "V horúčave pijem veľa vody, aj keď nie som smädný.", ok: true },
    { text: "Na poludnie sa hrám na slnku bez šiltovky.", ok: false },
    { text: "Pred hraním vonku sa natriem krémom na opaľovanie.", ok: true },
    { text: "Zostanem čakať v zaparkovanom aute na slnku.", ok: false },
    { text: "Keď je najväčšia horúčava, hrám sa v tieni.", ok: true },
    { text: "Keď sa mi točí hlava od horúčavy, nikomu to nepoviem.", ok: false },
  ],
  hmla: [
    { text: "V hmle si oblečiem svetlé oblečenie alebo reflexnú vestu.", ok: true },
    { text: "V hmle prebehnem cez cestu mimo priechodu.", ok: false },
    { text: "Cez cestu v hmle prechádzam len na priechode a dobre počúvam.", ok: true },
    { text: "V hmle jazdím na bicykli bez svetla.", ok: false },
    { text: "V hmle sa držím blízko dospelého.", ok: true },
    { text: "Myslím si, že ma vodič v hmle určite vidí.", ok: false },
  ],
  duha: [
    { text: "Dúhu hľadám, keď mám slnko za chrbtom a predo mnou ešte prší.", ok: true },
    { text: "Keď hľadám dúhu, pozerám sa priamo do slnka.", ok: false },
    { text: "Dúhu idem hľadať až vtedy, keď búrka odíde a prestane hrmieť.", ok: true },
    { text: "Bežím za dúhou cez cestu, aby som ju chytil.", ok: false },
    { text: "Malú dúhu si vyrobím rozprašovačom vody na slnku.", ok: true },
    { text: "Svietim si laserom do očí, keď skúšam pokusy so svetlom.", ok: false },
  ],
  povodne: [
    { text: "Držím sa ďaleko od rozvodneného potoka.", ok: true },
    { text: "Hrám sa pri rozvodnenom potoku alebo na moste nad ním.", ok: false },
    { text: "Keď voda stúpa, idem s dospelými vyššie – na kopec alebo hore do domu.", ok: true },
    { text: "Idem do zaplavenej pivnice zachrániť hračky.", ok: false },
    { text: "Poslúchnem hasičov, policajtov a záchranárov.", ok: true },
    { text: "Prebrodím tečúcu vodu, lebo vyzerá plytko.", ok: false },
  ],
  meranie: [
    { text: "Teplotu vzduchu meriam v tieni.", ok: true },
    { text: "Teplomer položím na slnko, aby ukázal viac.", ok: false },
    { text: "Počas búrky bežím skontrolovať zrážkomer.", ok: false },
    { text: "Zrážkomer postavím na otvorené miesto, ďalej od stromov.", ok: true },
    { text: "Merania si zapisujem každý deň v rovnakom čase.", ok: true },
    { text: "Vyleziem na strechu, aby som tam pripevnil vetromer.", ok: false },
  ],
};
