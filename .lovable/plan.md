# Európska mapa so satelitným podkladom, tlakom a frontmi

## Výsledok
Upraviť existujúcu stránku **Radar Európy** tak, aby sa vzhľadom priblížila dodanému obrázku: detailný satelitný podklad, zrážkový radar, čitateľné hranice a názvy miest, fronty a tlakové útvary. Nevytvárať ďalšiu duplicitnú mapu.

## Body na schválenie
1. **Satelitný podklad** namiesto súčasného tmavého podkladu. Pri priblížení sa načítajú detailnejšie snímky krajiny; nad nimi zostanú hranice a názvy miest. Satelitný podklad je fotografia krajiny, nie živá družicová snímka oblačnosti.
2. **Tri nezávislé vrstvy: Radar, Tlak, Fronty.** Tlak zobrazí izobary po 5 hPa a skutočné stredy výší/níží V/N s hodnotou. Fronty zobrazia modré trojuholníky, červené polkruhy a fialové oklúzie. Symboly budú čitateľné aj pri priblížení, bez zakrývania názvov miest.
3. **Rozšírenie tlakových dát na európsky výrez.** Súčasné výpočty pokrývajú iba strednú Európu. Rozšíriť zdroj aj spracovanie a overiť pokrytie; mimo dostupných dát sa nič nebude domýšľať. Zachovať spoločné ukladanie výsledkov a posledné dostupné dáta pri výpadku.
4. **Fronty s jasným označením pôvodu.** Súčasný hrubý automatický odhad nie je dostatočný na presné zakreslenie frontu ako v ukážke. Pred použitím na celej Európe preveriť hustejšie dáta a porovnanie s referenčnou synoptickou analýzou. Neisté fronty nezobrazovať; priblíženie nesmie predstierať presnosť, ktorú dáta nemajú. Ak nebude dostupný spoľahlivý zdroj, zobraziť nedostupnosť frontov namiesto vymyslenej čiary.
5. **Čas a export.** Radar si ponechá vlastnú animáciu. Tlak a fronty dostanú časovú os Teraz až +24 h po 3 hodinách; ich čas platnosti sa zobrazí oddelene od času radarového snímku. Stiahnutý obrázok zachová satelitný výrez, zvolené vrstvy, časy, legendu a súčasné tmavé rámovanie SWS.
6. **Overenie po priblížení aj na telefóne.** Skontrolovať celú Európu, detail západného Slovenska a Rakúska podobný ukážke, kombinovanie vrstiev, dostupnosť dát a stiahnutý obrázok.

## Technické riešenie
- Zachovať `/radar-europa`, existujúci radar OPERA a súčasný systém máp.
- Pre satelitný podklad preveriť Esri World Imagery, jeho aktuálne podmienky použitia, dostupnosť detailných dlaždíc a povinnú atribúciu. Verejná dostupnosť sama osebe neznamená neobmedzené bezplatné použitie; prípadný účet alebo poplatok vyžiadať pred zapojením.
- Rozšíriť povolené zdroje mapového proxy pre export bez umožnenia ľubovoľných adries.
- Tlak a fronty spracúvať výhradne za verejným meteorologickým endpointom so spoločnou cache; prehliadač dostáva iba hotové línie, nie modelové mriežky.
- Európske dáta oddeliť v cache od existujúceho stredoeurópskeho výrezu. Rozlíšenie a dávkovanie zvoliť podľa overeného pokrytia a limitov zdroja, nie zriediť údaje len kvôli rýchlosti.
- Zdieľať kreslenie synoptických symbolov medzi mapou a exportom; doplniť slovenské, anglické a nemecké názvy a údaje stránky.

## Bez zmien
- Samostatné mapy štátov, mapa `/mapa`, upozornenia a automatické hlásenia zostanú nezmenené.
- Číselné údaje všetkých európskych meteostaníc z referenčného obrázka nie sú súčasťou tejto úpravy.