/** Verzia aplikácie – zvýš pri každom nasadení, ktoré chceš používateľom oznámiť. */
export const APP_VERSION = "2026.09.07-1";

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