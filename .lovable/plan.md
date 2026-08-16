# Prečo pri Dunajskej Strede nie sú zrážky vidieť

## Čo ukázala kontrola

Stiahol som ten istý radarový snímok, aký používa web, a prehnal ho rovnakým výpočtom ako mapa:

- Nad výrezom Slovenska je 2 330 „mokrých“ buniek, po odstránení šumu 1 500.
- Vzniklo 28 súvislých oblastí. Iba jedna je veľká (526 buniek – to je sever). Ostatné majú 65 – 149 buniek a časť z nich leží na maďarskej strane, takže nad územím SR im zostane ešte menej.
- Aktuálny prah je 70 buniek nad SR (≈ 940 km²) plus 450 km². Polia okolo Dunajskej Stredy tesne prepadnú, preto sa nevykreslia ani nenahlásia.

Druhá vec: posledný beh o 21:00 (miestneho času) skončil s nula vzorkami – radarové dlaždice sa vtedy nestiahli. Kód to vyhodnotil ako „nikde neprší“ a zmazal aj posledné existujúce hlásenie o daždi. V databáze teraz nie je ani jedno hlásenie.

## Návrh riešenia

1. Znížiť prah veľkosti oblasti tak, aby sedel na skutočný dážď: `MIN_CELLS` zo 70 na cca 30 a minimálnu plochu zo 450 km² na cca 250 km² (silný dážď zo 800 na cca 500 km²). Erózia šumu (6 susedov) zostáva, takže osamotené echo sa naďalej ignoruje.
2. Počítať veľkosť oblasti z celého zhluku (aj cez hranicu), nie len z časti nad SR – pole nad Žitným ostrovom pokračujúce do Maďarska sa už nebude umelo krátiť. Pre priradenie k okresu sa naďalej použijú len body nad SR.
3. Znížiť `MIN_OKRES_CELLS` z 12 na cca 6, aby menší okres (Dunajská Streda, Šaľa, Bratislava) nevypadol len kvôli svojej rozlohe.
4. Ošetriť výpadok radaru: keď sa snímok nestiahne alebo je mriežka prázdna pri predchádzajúcom nenulovom behu, nemazať existujúce hlásenia – nechať ich vypršať štandardne (45 minút). Do záznamu úlohy zapísať, že šlo o výpadok.

Po zmene prahy platia rovnako pre mapu `/zrazky` aj pre automatické hlásenia (spoločný modul), takže čo bude na mape, to bude aj v hláseniach.

## Technická poznámka

Súbory: `src/lib/precip-clusters.ts` (prahy `MIN_CELLS`, `MIN_AREA_KM2`, `MIN_AREA_STRONG_KM2`), `src/lib/precip-cells.ts` a `src/lib/precip.server.ts` (plocha zhluku počítaná pred filtrom na SR, `MIN_OKRES_CELLS`, ochrana `clearStaleRain` pri prázdnej mriežke).
