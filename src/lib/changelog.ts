/** Verzia aplikácie – zvýš pri každom nasadení, ktoré chceš používateľom oznámiť. */
export const APP_VERSION = "2026.12.06-1";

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
    version: "2026.12.06-1",
    date: "6. 12. 2026",
    items: [
      "Nové upozornenie „Hrozba mrazu“ – zapneš si ho v profile pre svoj okres.",
      "Opravené upozornenie na blížiace sa zrážky – čas príchodu bol posunutý o hodinu.",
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