# Zosúladenie mapy zrážok a automatických hlásení dažďa

## Čo som zistil

V databáze sú teraz dve automatické hlásenia dažďa: Námestovo (18:20) a Dunajská Streda (18:10). Hlásenie pre Dunajskú Stredu pri behu o 18:20 nebolo zmazané, takže serverová detekcia tam stále „videla“ zrážky — mapa ich však nevykreslila.

Dôvod: mapa zrážok a automatické hlásenia používajú **dva rôzne, nezosúladené algoritmy** nad tým istým radarom.

| | Mapa `/zrazky` (klient) | Automatické hlásenia (server) |
|---|---|---|
| vzorkovanie | každý 3. pixel | každý 4. pixel |
| filtrácia šumu | erózia — bunka platí len ak má ≥6 mokrých susedov | žiadna |
| minimálna veľkosť | súvislý zhluk ≥70 buniek a ≥450 km² | 20 vzoriek kdekoľvek v okrese (aj rozhádzaných) |
| výsledok | slabé/roztrúsené echo sa nekreslí | slabé/roztrúsené echo vytvorí hlásenie |

Preto na severe (veľká súvislá oblasť) vidno aj mapu aj hlásenie, kým pri Dunajskej Strede stačilo pár rozptýlených pixelov na hlásenie, ale na mapu to nestačí.

## Riešenie

Zosúladiť serverovú detekciu s tým, čo mapa naozaj kreslí, aby hlásenie vzniklo len pre okres, ktorý by bol na mape vyfarbený.

1. V serverovej detekcii pridať rovnakú **eróziu šumu** ako na mape — pixel sa počíta len ak má dosť mokrých susedov (pracovať nad mriežkou, nie nad zoznamom bodov).
2. Zaviesť **kontrolu súvislosti**: zhluky menšie než prah mapy (≈450 km², resp. 800 km² pre silný dážď) sa zahodia ešte pred priradením k okresom.
3. Zvýšiť prah pre okres tak, aby zodpovedal mape (namiesto 20 rozptýlených vzoriek požadovať porovnateľnú plochu súvislých zrážok nad okresom).
4. Rovnaké prahy použiť aj pri mazaní neaktuálnych hlásení, takže hlásenie zmizne hneď, keď oblasť zmizne z mapy.
5. Zjednotiť krok vzorkovania (STEP) na rovnakú hodnotu ako mapa, aby čísla znamenali to isté.

Výsledok: čo je na mape zrážok, to bude aj v hláseniach — a naopak.

## Technická poznámka

Spoločnú logiku (erózia + flood-fill + plošné prahy) vyčleniť do zdieľaného modulu, ktorý použije klientská `precip-cells.ts` aj serverová `precip.server.ts`, aby sa prahy do budúcna nerozišli. Súbory: `src/lib/precip-cells.ts`, `src/lib/precip.server.ts`, `src/lib/precip-field.ts`.
