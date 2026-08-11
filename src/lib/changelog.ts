/** Verzia aplikácie – zvýš pri každom nasadení, ktoré chceš používateľom oznámiť. */
export const APP_VERSION = "2026.08.12-1";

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
      "Upozornenie na novú verziu sa teraz zobrazí automaticky po každom nasadení.",
      "Po aktualizácii sa zobrazí okno s prehľadom noviniek.",
      "Detail stanice na mobile: viditeľný názov aj tlačidlo zavrieť.",
      "Astronómia (pôvodne Obloha) a sťahovanie obrázkov pre všetkých.",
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