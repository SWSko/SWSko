# Obrázky priamo v texte článkov a predpovedí

## Čo pribudne
1. V editore článku aj predpovede (administrácia) tlačidlo **„Vložiť obrázok sem“** pri poli s textom.
   - Obrázok sa nahrá (rovnako zmenšený ako doterajšie fotky) a vloží sa presne tam, kde máš kurzor v texte.
   - V texte sa zobrazí krátka značka obrázka, za ňou môžeš normálne písať ďalej.
   - Voliteľný popis pod obrázkom.
2. Na verejnej stránke článku a predpovede sa obrázky ukážu **medzi odsekmi** na mieste, kam si ich vložil, s popisom pod nimi.
3. Hlavný obrázok (titulná fotka) zostáva ako doteraz — nič sa nemení na starých článkoch.
4. To isté aj pre heslá v SWSkopédii (voliteľné — ak nechceš, vynechám).

## Čo sa nemení
- Staré články a predpovede vyzerajú rovnako.
- Dizajn, farby, zdieľanie, počítadlá zostávajú.

## Technické detaily
- Značka v texte: `![popis](https://...)` na samostatnom riadku; upload cez existujúce úložisko obrázkov.
- Spoločný bezpečný renderer (len povolené https URL z nášho úložiska / http(s), žiadne HTML), použitý v aktuality.$slug, predpovede.$id, encyklopedia.$slug.
- Náhľady/popisy v zoznamoch a meta description značky odfiltrujú.
