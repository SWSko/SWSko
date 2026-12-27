/**
 * Novinky pre návštevníkov. Raz denne ráno z nich vznikne aktualita „Čo je nové na webe“
 * (release-notes.server.ts). Zápis je súčasťou kódu, takže sa oznámi až po nasadení.
 *
 * Patrí sem len to, čo vidí bežný používateľ. Nepatria sem zmeny pre administrátorov
 * a moderátorov ani úpravy na pozadí. `id` sa po nasadení nesmie meniť – podľa neho vieme,
 * čo už bolo oznámené. Zápisy staršie než mesiac sa môžu zmazať.
 */
export type ReleaseNote = {
  /** jedinečné, napr. „2026-12-27-obdobie-hlaseni“ */
  id: string;
  /** časť webu: Hlásenia, Mapy, Upozornenia… */
  area: string;
  /** jedna až dve vety zrozumiteľné každému */
  text: string;
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    id: "2026-12-27-obdobie-hlaseni",
    area: "Hlásenia",
    text: "Okrem aktuálnych hlásení si teraz pozrieš aj hlásenia za posledné 3, 6 alebo 12 hodín. Prepínač je hore na stránke Hlásenia.",
  },
  {
    id: "2026-12-27-palec",
    area: "Hlásenia",
    text: "Pri hlásení môžeš dať palec hore alebo dole. Pomôžeš tak overiť, či hlásenie naozaj sedí.",
  },
  {
    id: "2026-12-27-mrholenie",
    area: "Hlásenia",
    text: "Pribudla možnosť nahlásiť mrholenie.",
  },
  {
    id: "2026-12-27-poladovica",
    area: "Upozornenia",
    text: "Keď niekto v mraze nahlási mrholenie alebo dážď, jeho okres automaticky dostane upozornenie na riziko poľadovice. Platí tri hodiny od posledného hlásenia.",
  },
  {
    id: "2026-12-27-zoznam-okresov",
    area: "Upozornenia",
    text: "Zoznam okresov v upozorneniach SWS je na mobile prehľadnejší.",
  },
  {
    id: "2026-12-27-farebna-plocha",
    area: "Mapy",
    text: "Farebná plocha na mapách teploty a vetra funguje aj v zobrazení Slovensko a okolie, a to aj na obrázkoch na stiahnutie.",
  },
  {
    id: "2026-12-27-napoveda",
    area: "Nápoveda",
    text: "Otáznik v hlavičke vysvetlí stránku, na ktorej práve si. Prepracovali sme aj celý návod.",
  },
  {
    id: "2026-12-27-deti",
    area: "Pre deti",
    text: "Nová téma o tom, ako sa meria počasie, druhy oblakov, nové ilustrácie a lepšie kvízy.",
  },
];
