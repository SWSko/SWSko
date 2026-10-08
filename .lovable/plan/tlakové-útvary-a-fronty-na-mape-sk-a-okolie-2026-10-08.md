# Tlakové útvary a fronty na mape „SK a okolie“

Na spoločnú mapu Slovenska a okolitých krajín pribudnú dve nezávislé vrstvy: **Tlak** a **Fronty**. Zobrazia aktuálny stav aj predpoveď na najbližších 24 hodín.

## Čo uvidí návštevník

- **Tlak** — izobary v kroku 5 hPa a stredy tlakových útvarov označené **V** (výš) a **N** (níž) s hodnotou tlaku.
- **Fronty** — studený front modrou čiarou s trojuholníkmi, teplý červenou s polkruhmi a oklúzny fialovou kombináciou oboch symbolov.
- Kliknutie na front zobrazí jeho typ, čas platnosti a upozornenie, že ide o automatický odhad z modelových dát.
- Keď je zapnutá aspoň jedna z týchto vrstiev, pod mapou sa zobrazí časová os **Teraz, +3, +6, …, +24 hodín**.
- Ostatné vrstvy mapy zostanú kombinovateľné. Pri zapnutých frontoch a tlaku budú ich čiary vždy čitateľné nad radarom, ale pod číslami staníc a hláseniami.
- Stiahnutý obrázok mapy bude rešpektovať zvolené vrstvy aj čas a zachová súčasný tmavý vzhľad exportov.

## Zdroj a spôsob určenia

- Primárny zdroj bude **ICON-EU od DWD**: tlak prepočítaný na hladinu mora, teplota, vlhkosť a vietor vo výške približne 1,5 km. Dáta majú otvorenú licenciu CC BY 4.0.
- Izobary a stredy tlakových výší/níží sa vypočítajú priamo z tlakovej mriežky.
- Verejný, pravidelne aktualizovaný európsky zdroj frontov vo forme čiar pre mapu nie je dostupný. Fronty sa preto určia automaticky z teplotného rozhrania, vlhkosti, zmeny vetra a tlakovej brázdy.
- Automaticky určený front nebude označený ako oficiálna analýza meteorológa. Slabé alebo neisté rozhrania sa nezobrazia, aby mapa neklamala.
- Pri výpadku zdroja zostane dostupný posledný úspešný výpočet s viditeľným časom aktualizácie; staré dáta sa označia ako neaktuálne.

## Spracovanie dát

1. Nová pravidelná úloha po každom dostupnom behu modelu stiahne iba potrebné polia pre strednú Európu.
2. Dáta sa prevedú na ľahké mapové línie pre časy 0 až 24 hodín v trojhodinových krokoch.
3. Výsledok sa uloží do spoločnej cache, aby každý návštevník nesťahoval a nepočítal model nanovo.
4. Mapa načíta už hotové línie a pri posune časovej osi iba prepne platný čas.
5. Pri neúspešnom výpočte sa zachová posledná platná verzia; chyba jednej vrstvy nezablokuje ostatné mapy.

## Zapojenie do webu

- Rozšíriť prepínače vrstiev v `RegionMap` o **Tlak** a **Fronty** a doplniť slovenské, anglické a nemecké názvy, legendu a stav aktualizácie.
- Pridať mapové vykreslenie izobár, stredov výší/níží a symbolov frontov.
- Rozšíriť časovú os a adresu stránky o zvolený čas, aby sa konkrétny pohľad dal zdieľať.
- Doplniť rovnaké vrstvy do exportu obrázka z mapy „SK a okolie“ vrátane času platnosti a atribúcie DWD.
- Samostatné mapy krajín ani slovenská mapa `/mapa` sa v tomto kroku nemenia.

## Overenie

- Porovnať aktuálne izobary a polohu hlavných tlakových útvarov s referenčnou synoptickou mapou DWD.
- Pri vybraných situáciách skontrolovať, že studený front leží na správnej strane teplotného rozhrania a symboly ukazujú smer postupu.
- Overiť všetkých deväť časov od aktuálneho stavu po +24 hodín, kombinovanie s radarom a stiahnutý obrázok.
- Skontrolovať mapu a ovládanie na telefóne aj počítači a zabezpečiť, že pri nedostupných dátach mapa zostane použiteľná.
